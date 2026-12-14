package service

import (
	"context"
	"math"
	"strings"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/repository"
)

// EvalPromo ports promo_eval(): validates a code against a subtotal (sub) and the part of
// the subtotal the code applies to (elig), and returns the discount.
func EvalPromo(ctx context.Context, q database.Querier, branchID, code string, sub, elig float64) (*domain.PromoResult, error) {
	p, err := repository.GetPromoByCode(ctx, q, branchID, code)
	if err == domain.ErrNotFound {
		return &domain.PromoResult{Reason: "promo_invalid"}, nil
	}
	if err != nil {
		return nil, err
	}
	if !p.Active {
		return &domain.PromoResult{Reason: "promo_invalid"}, nil
	}
	now := repository.Now()
	if (p.StartsAt != nil && now.Before(*p.StartsAt)) || (p.EndsAt != nil && now.After(*p.EndsAt)) {
		return &domain.PromoResult{Reason: "promo_expired"}, nil
	}
	if p.MaxUses != nil && p.Uses >= *p.MaxUses {
		return &domain.PromoResult{Reason: "promo_used_up"}, nil
	}
	if sub < p.MinOrder {
		mo := p.MinOrder
		return &domain.PromoResult{Reason: "promo_min", MinOrder: &mo}, nil
	}
	if elig <= 0 {
		return &domain.PromoResult{Reason: "promo_no_items"}, nil
	}
	return &domain.PromoResult{OK: true, Code: p.Code, Discount: promoDiscount(p, elig), Kind: p.Kind, Value: p.Value, ItemIDs: p.ItemIDs}, nil
}

func promoDiscount(p *domain.PromoCode, elig float64) float64 {
	d := p.Value
	if p.Kind == "percent" {
		d = math.Round(elig * p.Value / 100)
	}
	if p.MaxDiscount != nil {
		d = math.Min(d, *p.MaxDiscount)
	}
	return math.Min(d, elig)
}

// CheckCartPromo prices a cart (not yet an order) and evaluates the code (ports *_check_promo).
func (s *Service) CheckCartPromo(ctx context.Context, branchID, code string, lines []domain.CartLine) (*domain.PromoResult, error) {
	if strings.TrimSpace(code) == "" {
		return &domain.PromoResult{Reason: "promo_invalid"}, nil
	}
	promo, _ := repository.GetPromoByCode(ctx, s.DB, branchID, code)
	var sub, elig float64
	for _, l := range lines {
		m, err := repository.GetMenuItem(ctx, s.DB, branchID, l.ID)
		if err != nil {
			continue
		}
		amt := m.Price * float64(clamp(l.Qty, 0, 99))
		sub += amt
		if promo == nil || promo.AppliesTo(m.ID) {
			elig += amt
		}
	}
	return EvalPromo(ctx, s.DB, branchID, code, sub, elig)
}

// orderSums ports promo_orders_sum(): totals of the unpaid, non-cancelled lines of the given orders.
func orderSums(ctx context.Context, q database.Querier, branchID, code string, orderIDs []string) (sub, elig float64, err error) {
	promo, _ := repository.GetPromoByCode(ctx, q, branchID, code)
	in, args := database.In(orderIDs)
	rows, err := q.QueryContext(ctx, `SELECT i.menu_item_id, i.qty * i.unit_price FROM order_items i JOIN orders o ON o.id = i.order_id
	 WHERE i.order_id IN (`+in+`) AND o.branch_id = ? AND i.status <> 'cancelled' AND o.status <> 'cancelled' AND o.payment_status = 'unpaid'`,
		append(args, branchID)...)
	if err != nil {
		return 0, 0, err
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		var amt float64
		if err := rows.Scan(&id, &amt); err != nil {
			return 0, 0, err
		}
		sub += amt
		if promo == nil || promo.AppliesTo(id) {
			elig += amt
		}
	}
	return sub, elig, rows.Err()
}

func clamp(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}
