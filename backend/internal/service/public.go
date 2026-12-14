package service

import (
	"context"
	"time"

	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/repository"
)

// PublicItem is a menu item as customers see it (no stock numbers or internal fields).
type PublicItem struct {
	ID            string   `json:"id"`
	CategoryID    *string  `json:"category_id"`
	NameEN        string   `json:"name_en"`
	NameBN        string   `json:"name_bn"`
	NameZH        string   `json:"name_zh"`
	DescriptionEN *string  `json:"description_en"`
	DescriptionBN *string  `json:"description_bn"`
	DescriptionZH *string  `json:"description_zh"`
	Price         float64  `json:"price"`
	OldPrice      *float64 `json:"old_price"`
	Featured      bool     `json:"featured"`
	Available     bool     `json:"available"`
	ImageURL      *string  `json:"image_url"`
	Best          bool     `json:"best"`
	Deal          bool     `json:"deal"`
	New           bool     `json:"new"`
}

type PublicOffer struct {
	Code        string     `json:"code"`
	Kind        string     `json:"kind"`
	Value       float64    `json:"value"`
	MinOrder    float64    `json:"min_order"`
	MaxDiscount *float64   `json:"max_discount"`
	EndsAt      *time.Time `json:"ends_at"`
	ItemIDs     []string   `json:"item_ids"`
}

type PublicBranch struct {
	Name                 string              `json:"name"`
	VATPercent           float64             `json:"vat_percent"`
	ServiceChargePercent float64             `json:"service_charge_percent"`
	IsOpen               bool                `json:"is_open"`
	StoreStatus          string              `json:"store_status"`
	OpeningHours         domain.OpeningHours `json:"opening_hours"`
	ClosedMessage        *string             `json:"closed_message"`
	SpecialEN            *string             `json:"special_en"`
	SpecialBN            *string             `json:"special_bn"`
	SpecialZH            *string             `json:"special_zh"`
	BkashNumber          *string             `json:"bkash_number"`
	NagadNumber          *string             `json:"nagad_number"`
	Phone                *string             `json:"phone"`
	Address              *string             `json:"address"`
	FacebookURL          *string             `json:"facebook_url"`
	PopupOn              bool                `json:"popup_on"`
	PopupTitle           *string             `json:"popup_title"`
	PopupText            *string             `json:"popup_text"`
	PopupCode            *string             `json:"popup_code"`
	TestMode             bool                `json:"test_mode"`
	WifiName             *string             `json:"wifi_name,omitempty"`
	WifiPassword         *string             `json:"wifi_password,omitempty"`
}

type PublicMenu struct {
	Branch     PublicBranch      `json:"branch"`
	Table      *map[string]int   `json:"table,omitempty"`
	Categories []domain.Category `json:"categories"`
	Items      []PublicItem      `json:"items"`
	Offers     []PublicOffer     `json:"offers"`
}

func (s *Service) publicBranch(b *domain.Branch) PublicBranch {
	return PublicBranch{
		Name: b.Name, VATPercent: b.VATPercent, ServiceChargePercent: b.ServiceChargePercent,
		IsOpen: StoreIsOpen(b, s.Loc, time.Now()), StoreStatus: b.StoreStatus, OpeningHours: b.OpeningHours,
		ClosedMessage: b.ClosedMessage, SpecialEN: b.SpecialEN, SpecialBN: b.SpecialBN, SpecialZH: b.SpecialZH,
		BkashNumber: b.BkashNumber, NagadNumber: b.NagadNumber, Phone: b.Phone, Address: b.Address, FacebookURL: b.FacebookURL,
		PopupOn: b.PopupOn, PopupTitle: b.PopupTitle, PopupText: b.PopupText, PopupCode: b.PopupCode, TestMode: b.PaymentsTestMode,
	}
}

// menuFor ports web_menu(): categories, items with best-seller/deal/new badges, and live offers.
func (s *Service) menuFor(ctx context.Context, b *domain.Branch) (*PublicMenu, error) {
	cats, err := repository.ListCategories(ctx, s.DB, b.ID)
	if err != nil {
		return nil, err
	}
	items, err := repository.ListMenuItems(ctx, s.DB, b.ID)
	if err != nil {
		return nil, err
	}
	now := repository.Now()
	bestIDs, err := repository.BestSellerIDs(ctx, s.DB, b.ID, now.AddDate(0, 0, -30), 4)
	if err != nil {
		return nil, err
	}
	promos, err := repository.ListPromos(ctx, s.DB, b.ID)
	if err != nil {
		return nil, err
	}
	best, deal := set(bestIDs), map[string]bool{}
	offers := []PublicOffer{}
	for _, p := range promos {
		live := p.Active && p.ShowOnWeb && (p.EndsAt == nil || p.EndsAt.After(now)) && (p.StartsAt == nil || !p.StartsAt.After(now))
		if !live {
			continue
		}
		for _, id := range p.ItemIDs {
			deal[id] = true
		}
		if p.MaxUses == nil || p.Uses < *p.MaxUses {
			offers = append(offers, PublicOffer{Code: p.Code, Kind: p.Kind, Value: p.Value, MinOrder: p.MinOrder, MaxDiscount: p.MaxDiscount, EndsAt: p.EndsAt, ItemIDs: p.ItemIDs})
		}
	}
	out := make([]PublicItem, 0, len(items))
	for _, m := range items {
		var old *float64
		if m.OldPrice != nil && *m.OldPrice > m.Price {
			old = m.OldPrice
		}
		out = append(out, PublicItem{
			ID: m.ID, CategoryID: m.CategoryID, NameEN: m.NameEN, NameBN: m.NameBN, NameZH: m.NameZH,
			DescriptionEN: m.DescriptionEN, DescriptionBN: m.DescriptionBN, DescriptionZH: m.DescriptionZH,
			Price: m.Price, OldPrice: old, Featured: m.Featured, Available: m.IsAvailable, ImageURL: m.ImageURL,
			Best: best[m.ID], Deal: deal[m.ID], New: m.CreatedAt.After(now.AddDate(0, 0, -14)),
		})
	}
	return &PublicMenu{Branch: s.publicBranch(b), Categories: cats, Items: out, Offers: offers}, nil
}

func (s *Service) WebMenu(ctx context.Context) (*PublicMenu, error) {
	b, err := repository.DefaultBranch(ctx, s.DB)
	if err != nil {
		return nil, err
	}
	return s.menuFor(ctx, b)
}

// QRMenu ports qr_menu(): the menu for a table, including Wi-Fi details.
func (s *Service) QRMenu(ctx context.Context, token string) (*PublicMenu, error) {
	t, err := repository.GetTableByToken(ctx, s.DB, token)
	if err != nil {
		return nil, err
	}
	b, err := repository.GetBranch(ctx, s.DB, t.BranchID)
	if err != nil {
		return nil, err
	}
	m, err := s.menuFor(ctx, b)
	if err != nil {
		return nil, err
	}
	m.Branch.WifiName, m.Branch.WifiPassword = b.WifiName, b.WifiPassword
	m.Table = &map[string]int{"number": t.Number, "seats": t.Seats}
	return m, nil
}

func (s *Service) WebBranchID(ctx context.Context) (string, error) {
	b, err := repository.DefaultBranch(ctx, s.DB)
	if err != nil {
		return "", err
	}
	return b.ID, nil
}

// PublicOrder is the order-tracking view customers get (ports qr_order_status()).
type PublicOrder struct {
	PublicID       string             `json:"public_id"`
	OrderNo        int64              `json:"order_no"`
	Status         domain.OrderStatus `json:"status"`
	Type           domain.OrderType   `json:"type"`
	Source         string             `json:"source"`
	PaymentStatus  string             `json:"payment_status"`
	PaymentMethod  *string            `json:"payment_method"`
	Subtotal       float64            `json:"subtotal"`
	Discount       float64            `json:"discount"`
	PromoCode      *string            `json:"promo_code"`
	VAT            float64            `json:"vat"`
	ServiceCharge  float64            `json:"service_charge"`
	DeliveryCharge float64            `json:"delivery_charge"`
	Total          float64            `json:"total"`
	Address        *string            `json:"address"`
	CancelReason   *string            `json:"cancel_reason"`
	Table          *int               `json:"table"`
	CreatedAt      time.Time          `json:"created_at"`
	AcceptedAt     *time.Time         `json:"accepted_at"`
	ReadyAt        *time.Time         `json:"ready_at"`
	TestMode       bool               `json:"test_mode"`
	Items          []PublicOrderItem  `json:"items"`
}

type PublicOrderItem struct {
	NameEN    string            `json:"name_en"`
	NameBN    string            `json:"name_bn"`
	NameZH    string            `json:"name_zh"`
	Qty       int               `json:"qty"`
	UnitPrice float64           `json:"unit_price"`
	Status    domain.ItemStatus `json:"status"`
}

func (s *Service) OrderStatus(ctx context.Context, publicID string) (*PublicOrder, error) {
	o, err := repository.GetOrderByPublicID(ctx, s.DB, publicID)
	if err != nil {
		return nil, err
	}
	if time.Since(o.CreatedAt) > 7*24*time.Hour {
		return nil, domain.ErrNotFound
	}
	b, err := repository.GetBranch(ctx, s.DB, o.BranchID)
	if err != nil {
		return nil, err
	}
	return toPublicOrder(o, b.PaymentsTestMode), nil
}

func toPublicOrder(o *domain.Order, testMode bool) *PublicOrder {
	items := make([]PublicOrderItem, 0, len(o.Items))
	for _, it := range o.Items {
		items = append(items, PublicOrderItem{NameEN: it.NameEN, NameBN: it.NameBN, NameZH: it.NameZH, Qty: it.Qty, UnitPrice: it.UnitPrice, Status: it.Status})
	}
	return &PublicOrder{
		PublicID: o.PublicID, OrderNo: o.OrderNo, Status: o.Status, Type: o.Type, Source: o.Source,
		PaymentStatus: o.PaymentStatus, PaymentMethod: o.PaymentMethod, Subtotal: o.Subtotal, Discount: o.Discount,
		PromoCode: o.PromoCode, VAT: o.VAT, ServiceCharge: o.ServiceCharge, DeliveryCharge: o.DeliveryCharge, Total: o.Total,
		Address: o.Address, CancelReason: o.CancelReason, Table: o.TableNumber, CreatedAt: o.CreatedAt,
		AcceptedAt: o.AcceptedAt, ReadyAt: o.ReadyAt, TestMode: testMode, Items: items,
	}
}

// MyOrders ports web_my_orders(): the customer's website orders from the last 60 days.
func (s *Service) MyOrders(ctx context.Context, customerID string) ([]*PublicOrder, error) {
	since := repository.Now().AddDate(0, 0, -60)
	orders, err := repository.ListOrders(ctx, s.DB, repository.OrderFilter{CustomerID: customerID, Source: "web", Since: &since, Limit: 30})
	if err != nil {
		return nil, err
	}
	out := make([]*PublicOrder, 0, len(orders))
	for _, o := range orders {
		out = append(out, toPublicOrder(o, false))
	}
	return out, nil
}

func set(ids []string) map[string]bool {
	m := make(map[string]bool, len(ids))
	for _, id := range ids {
		m[id] = true
	}
	return m
}
