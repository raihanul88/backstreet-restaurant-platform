package repository

import (
	"context"
	"strings"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
)

const promoCols = `p.id, p.branch_id, p.code, p.kind, p.value, p.min_order, p.max_discount, p.max_uses, p.starts_at, p.ends_at,
 p.active, p.show_on_web, p.item_ids, p.note, p.created_at,
 (SELECT COUNT(*) FROM orders o WHERE o.branch_id = p.branch_id AND UPPER(o.promo_code) = UPPER(p.code) AND o.status <> 'cancelled') AS uses`

func scanPromo(row interface{ Scan(...any) error }) (*domain.PromoCode, error) {
	var p domain.PromoCode
	var items string
	err := row.Scan(&p.ID, &p.BranchID, &p.Code, &p.Kind, &p.Value, &p.MinOrder, &p.MaxDiscount, &p.MaxUses, &p.StartsAt, &p.EndsAt,
		&p.Active, &p.ShowOnWeb, &items, &p.Note, &p.CreatedAt, &p.Uses)
	if err != nil {
		return nil, notFound(err)
	}
	p.ItemIDs = strs(items)
	return &p, nil
}

func ListPromos(ctx context.Context, q database.Querier, branchID string) ([]domain.PromoCode, error) {
	rows, err := q.QueryContext(ctx, `SELECT `+promoCols+` FROM promo_codes p WHERE p.branch_id = ? ORDER BY p.created_at DESC`, branchID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.PromoCode{}
	for rows.Next() {
		p, err := scanPromo(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *p)
	}
	return out, rows.Err()
}

// GetPromoByCode looks a code up case-insensitively.
func GetPromoByCode(ctx context.Context, q database.Querier, branchID, code string) (*domain.PromoCode, error) {
	return scanPromo(q.QueryRowContext(ctx, `SELECT `+promoCols+` FROM promo_codes p WHERE p.branch_id = ? AND UPPER(p.code) = ?`,
		branchID, strings.ToUpper(strings.TrimSpace(code))))
}

func InsertPromo(ctx context.Context, q database.Querier, p *domain.PromoCode) error {
	_, err := q.ExecContext(ctx, `INSERT INTO promo_codes (id, branch_id, code, kind, value, min_order, max_discount, max_uses,
	  starts_at, ends_at, active, show_on_web, item_ids, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		p.ID, p.BranchID, strings.ToUpper(strings.TrimSpace(p.Code)), p.Kind, p.Value, p.MinOrder, p.MaxDiscount, p.MaxUses,
		p.StartsAt, p.EndsAt, p.Active, p.ShowOnWeb, toJSON(p.ItemIDs), p.Note, p.CreatedAt)
	return err
}

func UpdatePromo(ctx context.Context, q database.Querier, branchID, id string, p Patch) error {
	if v, ok := p["item_ids"]; ok {
		p["item_ids"] = toJSON(v)
	}
	if v, ok := p["code"].(string); ok {
		p["code"] = strings.ToUpper(strings.TrimSpace(v))
	}
	return updateScoped(ctx, q, "promo_codes", branchID, id, p,
		"code", "kind", "value", "min_order", "max_discount", "max_uses", "starts_at", "ends_at", "active", "show_on_web", "item_ids", "note")
}

func DeletePromo(ctx context.Context, q database.Querier, branchID, id string) error {
	return deleteScoped(ctx, q, "promo_codes", branchID, id)
}
