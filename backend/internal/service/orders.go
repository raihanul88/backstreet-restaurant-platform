package service

import (
	"context"
	"math"
	"strings"
	"time"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/repository"
	"github.com/google/uuid"
)

// NewOrder is the common input for every way an order can be created (POS, phone, QR table, website).
type NewOrder struct {
	BranchID       string
	Type           domain.OrderType
	Source         string // pos | phone | qr | web
	Status         domain.OrderStatus
	TableID        *string
	CreatedBy      *string
	CustomerID     *string
	Guests         *int
	Lang           *string
	Note           *string
	CustomerName   *string
	CustomerPhone  *string
	Address        *string
	DeliveryCharge float64
	Paid           bool
	PaymentMethod  *string
	PaymentRef     *string
	Items          []domain.CartLine
	Promo          string
	MaxQty         int  // per line (99 for staff, 20 for customers)
	OnlyAvailable  bool // customers can't order sold-out dishes
}

// CreateOrder inserts an order with its lines, applies stock and promo, and recalculates totals,
// all in one transaction (replaces pos_create_order / qr_place_order / web_place_order).
func (s *Service) CreateOrder(ctx context.Context, in NewOrder) (*domain.Order, error) {
	var orderID string
	err := s.DB.WithTx(ctx, func(tx *database.Tx) error {
		no, err := repository.NextOrderNo(ctx, tx, in.BranchID)
		if err != nil {
			return err
		}
		now := repository.Now()
		o := &domain.Order{
			ID: uuid.NewString(), PublicID: uuid.NewString(), BranchID: in.BranchID, OrderNo: no,
			Type: in.Type, Source: in.Source, Status: in.Status, TableID: in.TableID, CreatedBy: in.CreatedBy, CustomerID: in.CustomerID,
			Guests: in.Guests, Lang: in.Lang, Note: trimPtr(in.Note, 300), CustomerName: trimPtr(in.CustomerName, 100),
			CustomerPhone: trimPtr(in.CustomerPhone, 30), Address: trimPtr(in.Address, 250), DeliveryCharge: in.DeliveryCharge,
			PaymentStatus: "unpaid", PaymentMethod: in.PaymentMethod, PaymentRef: in.PaymentRef, CreatedAt: now,
		}
		if in.Paid {
			o.PaymentStatus, o.PaidAt = "paid", &now
		}
		if err := repository.InsertOrder(ctx, tx, o); err != nil {
			return err
		}
		maxQty := in.MaxQty
		if maxQty == 0 {
			maxQty = 99
		}
		lines := 0
		for _, l := range in.Items {
			qty := clamp(l.Qty, 0, maxQty)
			if qty == 0 {
				continue
			}
			m, err := repository.GetMenuItem(ctx, tx, in.BranchID, l.ID)
			if err == domain.ErrNotFound {
				if in.OnlyAvailable {
					return domain.Bad("item_unavailable")
				}
				return domain.Bad("item_not_found")
			}
			if err != nil {
				return err
			}
			if in.OnlyAvailable && !m.IsAvailable {
				return domain.Bad("item_unavailable")
			}
			if m.StockQty != nil {
				if *m.StockQty < qty {
					return domain.Conflict("out_of_stock")
				}
				if err := repository.AdjustStock(ctx, tx, m.ID, -qty); err != nil {
					return err
				}
			}
			if err := repository.InsertOrderItem(ctx, tx, &domain.OrderItem{
				ID: uuid.NewString(), OrderID: o.ID, MenuItemID: m.ID, Qty: qty, UnitPrice: m.Price,
				Note: trimPtr(l.Note, 200), Status: domain.ItemWaiting,
			}); err != nil {
				return err
			}
			lines++
		}
		if lines == 0 {
			return domain.Bad("empty_order")
		}
		if code := strings.TrimSpace(in.Promo); code != "" {
			sub, elig, err := orderSums(ctx, tx, in.BranchID, code, []string{o.ID})
			if err != nil {
				return err
			}
			pr, err := EvalPromo(ctx, tx, in.BranchID, code, sub, elig)
			if err != nil {
				return err
			}
			if !pr.OK {
				return domain.Bad(pr.Reason)
			}
			if err := repository.UpdateOrder(ctx, tx, o.ID, repository.Patch{"promo_code": pr.Code}); err != nil {
				return err
			}
		}
		orderID = o.ID
		return recalc(ctx, tx, o.ID)
	})
	if err != nil {
		return nil, err
	}
	o, err := repository.GetOrderByID(ctx, s.DB, orderID)
	if err == nil {
		s.Hub.Publish(o.BranchID, EvOrderCreated, o)
	}
	return o, err
}

// recalc ports recalc_order(): subtotal, promo discount, VAT, service charge and total.
func recalc(ctx context.Context, q database.Querier, orderID string) error {
	o, err := repository.GetOrderByID(ctx, q, orderID)
	if err != nil {
		return err
	}
	b, err := repository.GetBranch(ctx, q, o.BranchID)
	if err != nil {
		return err
	}
	var promo *domain.PromoCode
	if o.PromoCode != nil {
		promo, _ = repository.GetPromoByCode(ctx, q, o.BranchID, *o.PromoCode)
	}
	var sub, elig float64
	for _, it := range o.Items {
		if it.Status == domain.ItemCancelled {
			continue
		}
		amt := float64(it.Qty) * it.UnitPrice
		sub += amt
		if promo != nil && promo.AppliesTo(it.MenuItemID) {
			elig += amt
		}
	}
	disc := o.Discount
	if promo != nil {
		disc = promoDiscount(promo, elig)
	} else if o.PromoCode == nil {
		disc = math.Min(disc, sub)
	}
	disc = math.Min(math.Max(disc, 0), sub)
	base := sub - disc
	vat := math.Round(base * b.VATPercent / 100)
	sc := math.Round(base * b.ServiceChargePercent / 100)
	return repository.UpdateOrder(ctx, q, orderID, repository.Patch{
		"subtotal": sub, "discount": disc, "vat": vat, "service_charge": sc, "total": base + vat + sc + o.DeliveryCharge,
	})
}

// transition ports trg_orders_before/after: stamps lifecycle timestamps, cascades the new
// status to the order lines and puts stock back when lines are cancelled.
func transition(ctx context.Context, q database.Querier, o *domain.Order, to domain.OrderStatus, extra repository.Patch) error {
	p := repository.Patch{}
	for k, v := range extra {
		p[k] = v
	}
	now := repository.Now()
	if to != o.Status {
		p["status"] = to
		stamp := func(col string, cur *time.Time) {
			if cur == nil {
				p[col] = now
			}
		}
		if o.Status == domain.StatusPending && to != domain.StatusCancelled {
			stamp("accepted_at", o.AcceptedAt)
		}
		switch to {
		case domain.StatusPreparing:
			stamp("started_at", o.StartedAt)
		case domain.StatusReady:
			stamp("started_at", o.StartedAt)
			stamp("ready_at", o.ReadyAt)
		case domain.StatusServed:
			stamp("served_at", o.ServedAt)
		case domain.StatusOutForDelivery:
			stamp("out_at", o.OutAt)
		case domain.StatusDelivered:
			stamp("delivered_at", o.DeliveredAt)
		case domain.StatusPaid:
			stamp("closed_at", o.ClosedAt)
		case domain.StatusCancelled:
			stamp("cancelled_at", o.CancelledAt)
		}
	}
	if p["payment_status"] == "paid" && o.PaidAt == nil {
		p["paid_at"] = now
	}
	if err := repository.UpdateOrder(ctx, q, o.ID, p); err != nil {
		return err
	}
	if to == o.Status {
		return nil
	}
	// Cascade to lines.
	var from []domain.ItemStatus
	var target domain.ItemStatus
	switch to {
	case domain.StatusPreparing:
		from, target = []domain.ItemStatus{domain.ItemWaiting}, domain.ItemPreparing
	case domain.StatusReady, domain.StatusOutForDelivery:
		from, target = []domain.ItemStatus{domain.ItemWaiting, domain.ItemPreparing}, domain.ItemReady
	case domain.StatusServed, domain.StatusDelivered, domain.StatusPaid:
		from, target = []domain.ItemStatus{domain.ItemWaiting, domain.ItemPreparing, domain.ItemReady}, domain.ItemServed
	case domain.StatusCancelled:
		from, target = []domain.ItemStatus{domain.ItemWaiting, domain.ItemPreparing, domain.ItemReady, domain.ItemServed}, domain.ItemCancelled
	default:
		return nil
	}
	for _, it := range o.Items {
		if !containsStatus(from, it.Status) {
			continue
		}
		ip := repository.Patch{"status": target}
		if (target == domain.ItemReady || target == domain.ItemServed) && it.ReadyAt == nil {
			ip["ready_at"] = now
		}
		if err := repository.UpdateOrderItem(ctx, q, it.ID, ip); err != nil {
			return err
		}
		if target == domain.ItemCancelled {
			if err := repository.AdjustStock(ctx, q, it.MenuItemID, it.Qty); err != nil {
				return err
			}
		}
	}
	if to == domain.StatusCancelled {
		return recalc(ctx, q, o.ID)
	}
	return nil
}

func containsStatus(list []domain.ItemStatus, s domain.ItemStatus) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}

// mutate loads an order in a transaction, runs fn, then publishes the updated order.
func (s *Service) mutate(ctx context.Context, branchID, orderID string, fn func(tx *database.Tx, o *domain.Order) error) (*domain.Order, error) {
	err := s.DB.WithTx(ctx, func(tx *database.Tx) error {
		o, err := repository.GetOrder(ctx, tx, branchID, orderID)
		if err != nil {
			return err
		}
		return fn(tx, o)
	})
	if err != nil {
		return nil, err
	}
	o, err := repository.GetOrder(ctx, s.DB, branchID, orderID)
	if err == nil {
		s.Hub.Publish(branchID, EvOrderUpdated, o)
	}
	return o, err
}

// SetStatus is used by kitchen, POS and delivery screens to move an order along.
func (s *Service) SetStatus(ctx context.Context, branchID, orderID string, to domain.OrderStatus, reason string) (*domain.Order, error) {
	if !to.Valid() || to == domain.StatusPending {
		return nil, domain.Bad("bad_status")
	}
	return s.mutate(ctx, branchID, orderID, func(tx *database.Tx, o *domain.Order) error {
		if o.Status == domain.StatusCancelled || o.Status == domain.StatusPaid && to != domain.StatusPaid {
			return domain.Conflict("order_closed")
		}
		extra := repository.Patch{}
		if to == domain.StatusCancelled && reason != "" {
			extra["cancel_reason"] = truncate(reason, 200)
		}
		return transition(ctx, tx, o, to, extra)
	})
}

// SetItemStatus ports the kitchen "tick a dish" flow plus trg_items_after's auto-advance.
func (s *Service) SetItemStatus(ctx context.Context, branchID, itemID string, to domain.ItemStatus) (*domain.Order, error) {
	var orderID string
	if err := s.DB.QueryRowContext(ctx, `SELECT i.order_id FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.id = ? AND o.branch_id = ?`,
		itemID, branchID).Scan(&orderID); err != nil {
		return nil, domain.ErrNotFound
	}
	return s.mutate(ctx, branchID, orderID, func(tx *database.Tx, o *domain.Order) error {
		var cur *domain.OrderItem
		for i := range o.Items {
			if o.Items[i].ID == itemID {
				cur = &o.Items[i]
			}
		}
		if cur.Status == to {
			return nil
		}
		p := repository.Patch{"status": to}
		switch to {
		case domain.ItemReady, domain.ItemServed:
			if cur.ReadyAt == nil {
				p["ready_at"] = repository.Now()
			}
		case domain.ItemWaiting, domain.ItemPreparing:
			p["ready_at"] = nil
		}
		if err := repository.UpdateOrderItem(ctx, tx, itemID, p); err != nil {
			return err
		}
		if to == domain.ItemCancelled && cur.Status != domain.ItemCancelled {
			if err := repository.AdjustStock(ctx, tx, cur.MenuItemID, cur.Qty); err != nil {
				return err
			}
		}
		cur.Status = to
		if err := recalc(ctx, tx, o.ID); err != nil {
			return err
		}
		// Auto-advance the order when the kitchen ticks dishes.
		var total, ready, prep int
		for _, it := range o.Items {
			if it.Status != domain.ItemCancelled {
				total++
			}
			if it.Status == domain.ItemReady || it.Status == domain.ItemServed {
				ready++
			}
			if it.Status == domain.ItemPreparing || it.Status == domain.ItemReady || it.Status == domain.ItemServed {
				prep++
			}
		}
		next := o.Status
		if total > 0 && ready == total && (o.Status == domain.StatusNew || o.Status == domain.StatusPreparing) {
			next = domain.StatusReady
		} else if prep > 0 && o.Status == domain.StatusNew {
			next = domain.StatusPreparing
		}
		if next == o.Status {
			return nil
		}
		fresh, err := repository.GetOrderByID(ctx, tx, o.ID)
		if err != nil {
			return err
		}
		return transition(ctx, tx, fresh, next, nil)
	})
}

// Settle ports pos_settle(): marks orders paid and closes them (delivery orders close once delivered).
func (s *Service) Settle(ctx context.Context, branchID string, ids []string, method, ref string) (int, error) {
	if !domain.PayMethods[method] {
		return 0, domain.Bad("bad_payment")
	}
	n := 0
	for _, id := range ids {
		_, err := s.mutate(ctx, branchID, id, func(tx *database.Tx, o *domain.Order) error {
			if o.Status == domain.StatusCancelled {
				return nil
			}
			p := repository.Patch{"payment_status": "paid"}
			if o.PaymentStatus != "paid" {
				p["payment_method"] = method
				p["payment_ref"] = nilIfEmpty(ref)
			}
			to := domain.StatusPaid
			if o.Type == domain.TypeDelivery && o.Status != domain.StatusDelivered {
				to = o.Status
			}
			n++
			return transition(ctx, tx, o, to, p)
		})
		if err != nil {
			return n, err
		}
	}
	return n, nil
}

// AcceptWeb ports pos_accept_web(): the counter accepts a pending website order.
func (s *Service) AcceptWeb(ctx context.Context, branchID, orderID string, paid bool) (*domain.Order, error) {
	return s.mutate(ctx, branchID, orderID, func(tx *database.Tx, o *domain.Order) error {
		if o.Status != domain.StatusPending {
			return domain.Conflict("not_pending")
		}
		p := repository.Patch{}
		if paid {
			p["payment_status"] = "paid"
		}
		return transition(ctx, tx, o, domain.StatusNew, p)
	})
}

// RejectWeb ports pos_reject_web().
func (s *Service) RejectWeb(ctx context.Context, branchID, orderID, reason string) (*domain.Order, error) {
	return s.mutate(ctx, branchID, orderID, func(tx *database.Tx, o *domain.Order) error {
		if o.Status != domain.StatusPending {
			return domain.Conflict("not_pending")
		}
		return transition(ctx, tx, o, domain.StatusCancelled, repository.Patch{"cancel_reason": nilIfEmpty(truncate(reason, 200))})
	})
}

// AssignRider sets or clears the rider on a delivery order.
func (s *Service) AssignRider(ctx context.Context, branchID, orderID string, riderID *string) (*domain.Order, error) {
	return s.mutate(ctx, branchID, orderID, func(tx *database.Tx, o *domain.Order) error {
		return repository.UpdateOrder(ctx, tx, o.ID, repository.Patch{"rider_id": riderID})
	})
}

// ApplyPromo ports pos_apply_promo(): applies (or with an empty code removes) a promo across
// a table's open bills. Percent codes go on every bill; flat codes on the biggest one.
func (s *Service) ApplyPromo(ctx context.Context, branchID string, ids []string, code string) (*domain.PromoResult, error) {
	code = strings.TrimSpace(code)
	var res *domain.PromoResult
	err := s.DB.WithTx(ctx, func(tx *database.Tx) error {
		open := []*domain.Order{}
		for _, id := range ids {
			o, err := repository.GetOrder(ctx, tx, branchID, id)
			if err != nil {
				return err
			}
			if o.Status != domain.StatusCancelled && o.PaymentStatus == "unpaid" {
				open = append(open, o)
			}
		}
		if code == "" {
			for _, o := range open {
				if err := repository.UpdateOrder(ctx, tx, o.ID, repository.Patch{"promo_code": nil, "discount": 0}); err != nil {
					return err
				}
				if err := recalc(ctx, tx, o.ID); err != nil {
					return err
				}
			}
			res = &domain.PromoResult{OK: true}
			return nil
		}
		sub, elig, err := orderSums(ctx, tx, branchID, code, ids)
		if err != nil {
			return err
		}
		if res, err = EvalPromo(ctx, tx, branchID, code, sub, elig); err != nil || !res.OK {
			return err
		}
		targets := open
		if res.Kind != "percent" && len(open) > 1 {
			var best *domain.Order
			bestElig := -1.0
			for _, o := range open {
				_, e, err := orderSums(ctx, tx, branchID, code, []string{o.ID})
				if err != nil {
					return err
				}
				if e > bestElig {
					best, bestElig = o, e
				}
			}
			targets = []*domain.Order{best}
		}
		for _, o := range targets {
			if err := repository.UpdateOrder(ctx, tx, o.ID, repository.Patch{"promo_code": res.Code}); err != nil {
				return err
			}
			if err := recalc(ctx, tx, o.ID); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	for _, id := range ids {
		if o, err := repository.GetOrder(ctx, s.DB, branchID, id); err == nil {
			s.Hub.Publish(branchID, EvOrderUpdated, o)
		}
	}
	return res, nil
}

// PayTest ports qr_pay_test(): lets customers try bKash/Nagad while payments are in test mode.
func (s *Service) PayTest(ctx context.Context, publicID, method string) error {
	if method != "bkash" && method != "nagad" {
		return domain.Bad("bad_method")
	}
	o, err := repository.GetOrderByPublicID(ctx, s.DB, publicID)
	if err != nil {
		return err
	}
	b, err := repository.GetBranch(ctx, s.DB, o.BranchID)
	if err != nil {
		return err
	}
	if !b.PaymentsTestMode {
		return domain.Conflict("test_mode_off")
	}
	if o.Status == domain.StatusCancelled {
		return domain.Conflict("cancelled")
	}
	if o.PaymentStatus == "paid" {
		return nil
	}
	_, err = s.mutate(ctx, o.BranchID, o.ID, func(tx *database.Tx, o *domain.Order) error {
		ref := "TEST-" + strings.ToUpper(strings.ReplaceAll(uuid.NewString(), "-", "")[:8])
		return transition(ctx, tx, o, o.Status, repository.Patch{"payment_status": "paid", "payment_method": method, "payment_ref": ref})
	})
	return err
}

func trimPtr(s *string, max int) *string {
	if s == nil {
		return nil
	}
	v := strings.TrimSpace(*s)
	if v == "" {
		return nil
	}
	v = truncate(v, max)
	return &v
}

func truncate(s string, max int) string {
	r := []rune(strings.TrimSpace(s))
	if len(r) > max {
		r = r[:max]
	}
	return string(r)
}

func nilIfEmpty(s string) any {
	if strings.TrimSpace(s) == "" {
		return nil
	}
	return strings.TrimSpace(s)
}
