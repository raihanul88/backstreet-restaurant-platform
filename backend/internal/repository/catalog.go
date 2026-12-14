package repository

import (
	"context"
	"time"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
)

// ---------- categories ----------

func ListCategories(ctx context.Context, q database.Querier, branchID string) ([]domain.Category, error) {
	rows, err := q.QueryContext(ctx, `SELECT id, branch_id, name_en, name_bn, name_zh, sort_order FROM categories WHERE branch_id = ? ORDER BY sort_order, name_en`, branchID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.Category{}
	for rows.Next() {
		var c domain.Category
		if err := rows.Scan(&c.ID, &c.BranchID, &c.NameEN, &c.NameBN, &c.NameZH, &c.SortOrder); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func InsertCategory(ctx context.Context, q database.Querier, c *domain.Category) error {
	_, err := q.ExecContext(ctx, `INSERT INTO categories (id, branch_id, name_en, name_bn, name_zh, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
		c.ID, c.BranchID, c.NameEN, c.NameBN, c.NameZH, c.SortOrder)
	return err
}

func UpdateCategory(ctx context.Context, q database.Querier, branchID, id string, p Patch) error {
	return updateScoped(ctx, q, "categories", branchID, id, p, "name_en", "name_bn", "name_zh", "sort_order")
}

func DeleteCategory(ctx context.Context, q database.Querier, branchID, id string) error {
	if _, err := q.ExecContext(ctx, `UPDATE menu_items SET category_id = NULL WHERE category_id = ? AND branch_id = ?`, id, branchID); err != nil {
		return err
	}
	return deleteScoped(ctx, q, "categories", branchID, id)
}

// ---------- menu items ----------

const menuCols = `id, branch_id, category_id, name_en, name_bn, name_zh, description_en, description_bn, description_zh,
 price, old_price, is_available, featured, image_url, stock_qty, low_stock_at, sort_order, created_at`

func scanMenuItem(row interface{ Scan(...any) error }) (*domain.MenuItem, error) {
	var m domain.MenuItem
	err := row.Scan(&m.ID, &m.BranchID, &m.CategoryID, &m.NameEN, &m.NameBN, &m.NameZH, &m.DescriptionEN, &m.DescriptionBN, &m.DescriptionZH,
		&m.Price, &m.OldPrice, &m.IsAvailable, &m.Featured, &m.ImageURL, &m.StockQty, &m.LowStockAt, &m.SortOrder, &m.CreatedAt)
	if err != nil {
		return nil, notFound(err)
	}
	return &m, nil
}

// ListMenuItems returns the live menu (archived dishes excluded).
func ListMenuItems(ctx context.Context, q database.Querier, branchID string) ([]domain.MenuItem, error) {
	return listMenuItems(ctx, q, branchID, false)
}

// ListAllMenuItems includes archived dishes (used by reports so old sales keep their category).
func ListAllMenuItems(ctx context.Context, q database.Querier, branchID string) ([]domain.MenuItem, error) {
	return listMenuItems(ctx, q, branchID, true)
}

func listMenuItems(ctx context.Context, q database.Querier, branchID string, withArchived bool) ([]domain.MenuItem, error) {
	query := `SELECT ` + menuCols + ` FROM menu_items WHERE branch_id = ?`
	args := []any{branchID}
	if !withArchived {
		query += ` AND archived = ?`
		args = append(args, false)
	}
	// Menu order: category order first, then the dish's position inside its category.
	rows, err := q.QueryContext(ctx, query+` ORDER BY COALESCE((SELECT c.sort_order FROM categories c WHERE c.id = menu_items.category_id), 9999),
	   sort_order, name_en`, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.MenuItem{}
	for rows.Next() {
		m, err := scanMenuItem(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *m)
	}
	return out, rows.Err()
}

func GetMenuItem(ctx context.Context, q database.Querier, branchID, id string) (*domain.MenuItem, error) {
	return scanMenuItem(q.QueryRowContext(ctx, `SELECT `+menuCols+` FROM menu_items WHERE id = ? AND branch_id = ? AND archived = ?`, id, branchID, false))
}

func InsertMenuItem(ctx context.Context, q database.Querier, m *domain.MenuItem) error {
	_, err := q.ExecContext(ctx, `INSERT INTO menu_items (`+menuCols+`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		m.ID, m.BranchID, m.CategoryID, m.NameEN, m.NameBN, m.NameZH, m.DescriptionEN, m.DescriptionBN, m.DescriptionZH,
		m.Price, m.OldPrice, m.IsAvailable, m.Featured, m.ImageURL, m.StockQty, m.LowStockAt, m.SortOrder, m.CreatedAt)
	return err
}

var menuEditable = []string{"category_id", "name_en", "name_bn", "name_zh", "description_en", "description_bn", "description_zh",
	"price", "old_price", "is_available", "featured", "image_url", "stock_qty", "low_stock_at", "sort_order"}

func UpdateMenuItem(ctx context.Context, q database.Querier, branchID, id string, p Patch) error {
	return updateScoped(ctx, q, "menu_items", branchID, id, p, menuEditable...)
}

func DeleteMenuItem(ctx context.Context, q database.Querier, branchID, id string) error {
	var used int
	if err := q.QueryRowContext(ctx, `SELECT COUNT(*) FROM order_items WHERE menu_item_id = ?`, id).Scan(&used); err != nil {
		return err
	}
	if used > 0 {
		// Keep order history intact: archive instead of deleting.
		return updateScoped(ctx, q, "menu_items", branchID, id, Patch{"archived": true, "is_available": false, "featured": false},
			"archived", "is_available", "featured")
	}
	return deleteScoped(ctx, q, "menu_items", branchID, id)
}

// AdjustStock decrements (negative delta) or restores stock for tracked items and keeps availability in sync.
func AdjustStock(ctx context.Context, q database.Querier, itemID string, delta int) error {
	_, err := q.ExecContext(ctx, `UPDATE menu_items SET stock_qty = stock_qty + ?,
	   is_available = CASE WHEN stock_qty + ? > 0 THEN ? ELSE ? END
	 WHERE id = ? AND stock_qty IS NOT NULL`, delta, delta, true, false, itemID)
	return err
}

// BestSellerIDs returns the top-selling item ids since the given time.
func BestSellerIDs(ctx context.Context, q database.Querier, branchID string, since time.Time, limit int) ([]string, error) {
	rows, err := q.QueryContext(ctx, `SELECT oi.menu_item_id FROM order_items oi JOIN orders o ON o.id = oi.order_id
	 WHERE o.branch_id = ? AND o.status <> 'cancelled' AND oi.status <> 'cancelled' AND o.created_at > ?
	 GROUP BY oi.menu_item_id ORDER BY SUM(oi.qty) DESC LIMIT ?`, branchID, since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

// ---------- shared ----------

func updateScoped(ctx context.Context, q database.Querier, table, branchID, id string, p Patch, allowed ...string) error {
	set, args := p.set(allowed...)
	if set == "" {
		return nil
	}
	res, err := q.ExecContext(ctx, `UPDATE `+table+` SET `+set+` WHERE id = ? AND branch_id = ?`, append(args, id, branchID)...)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func deleteScoped(ctx context.Context, q database.Querier, table, branchID, id string) error {
	res, err := q.ExecContext(ctx, `DELETE FROM `+table+` WHERE id = ? AND branch_id = ?`, id, branchID)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return domain.ErrNotFound
	}
	return nil
}
