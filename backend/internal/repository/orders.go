package repository

import (
	"context"
	"strings"
	"time"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
)

const orderCols = `o.id, o.public_id, o.branch_id, o.order_no, o.type, o.source, o.status, o.table_id, t.number, o.rider_id, r.name, r.phone,
 o.created_by, o.customer_id, o.guests, o.lang, o.note, o.customer_name, o.customer_phone, o.address,
 o.subtotal, o.discount, o.vat, o.service_charge, o.delivery_charge, o.total, o.promo_code,
 o.payment_status, o.payment_method, o.payment_ref, o.cancel_reason,
 o.created_at, o.accepted_at, o.started_at, o.ready_at, o.served_at, o.out_at, o.delivered_at, o.paid_at, o.closed_at, o.cancelled_at`

const orderFrom = ` FROM orders o LEFT JOIN dining_tables t ON t.id = o.table_id LEFT JOIN riders r ON r.id = o.rider_id`

func scanOrder(row interface{ Scan(...any) error }) (*domain.Order, error) {
	var o domain.Order
	err := row.Scan(&o.ID, &o.PublicID, &o.BranchID, &o.OrderNo, &o.Type, &o.Source, &o.Status, &o.TableID, &o.TableNumber, &o.RiderID, &o.RiderName, &o.RiderPhone,
		&o.CreatedBy, &o.CustomerID, &o.Guests, &o.Lang, &o.Note, &o.CustomerName, &o.CustomerPhone, &o.Address,
		&o.Subtotal, &o.Discount, &o.VAT, &o.ServiceCharge, &o.DeliveryCharge, &o.Total, &o.PromoCode,
		&o.PaymentStatus, &o.PaymentMethod, &o.PaymentRef, &o.CancelReason,
		&o.CreatedAt, &o.AcceptedAt, &o.StartedAt, &o.ReadyAt, &o.ServedAt, &o.OutAt, &o.DeliveredAt, &o.PaidAt, &o.ClosedAt, &o.CancelledAt)
	if err != nil {
		return nil, notFound(err)
	}
	o.Items = []domain.OrderItem{}
	return &o, nil
}

// OrderFilter narrows ListOrders. Zero values mean "no filter".
type OrderFilter struct {
	BranchID   string
	Statuses   []domain.OrderStatus
	Types      []domain.OrderType
	Source     string
	CustomerID string
	Since      *time.Time
	Unpaid     bool
	Limit      int
}

func ListOrders(ctx context.Context, q database.Querier, f OrderFilter) ([]*domain.Order, error) {
	where := []string{"1 = 1"}
	var args []any
	if f.BranchID != "" {
		where, args = append(where, "o.branch_id = ?"), append(args, f.BranchID)
	}
	if len(f.Statuses) > 0 {
		in, a := database.In(f.Statuses)
		where, args = append(where, "o.status IN ("+in+")"), append(args, a...)
	}
	if len(f.Types) > 0 {
		in, a := database.In(f.Types)
		where, args = append(where, "o.type IN ("+in+")"), append(args, a...)
	}
	if f.Source != "" {
		where, args = append(where, "o.source = ?"), append(args, f.Source)
	}
	if f.CustomerID != "" {
		where, args = append(where, "o.customer_id = ?"), append(args, f.CustomerID)
	}
	if f.Since != nil {
		where, args = append(where, "o.created_at > ?"), append(args, *f.Since)
	}
	if f.Unpaid {
		where = append(where, "o.payment_status = 'unpaid'")
	}
	query := `SELECT ` + orderCols + orderFrom + ` WHERE ` + strings.Join(where, " AND ") + ` ORDER BY o.created_at DESC`
	if f.Limit > 0 {
		query += ` LIMIT ?`
		args = append(args, f.Limit)
	}
	rows, err := q.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []*domain.Order{}
	for rows.Next() {
		o, err := scanOrder(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return out, attachItems(ctx, q, out)
}

func attachItems(ctx context.Context, q database.Querier, orders []*domain.Order) error {
	if len(orders) == 0 {
		return nil
	}
	byID := make(map[string]*domain.Order, len(orders))
	ids := make([]string, 0, len(orders))
	for _, o := range orders {
		byID[o.ID] = o
		ids = append(ids, o.ID)
	}
	in, args := database.In(ids)
	rows, err := q.QueryContext(ctx, `SELECT i.id, i.order_id, i.menu_item_id, m.name_en, m.name_bn, m.name_zh, i.qty, i.unit_price, i.note, i.status, i.ready_at
	 FROM order_items i JOIN menu_items m ON m.id = i.menu_item_id WHERE i.order_id IN (`+in+`) ORDER BY m.name_en`, args...)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var it domain.OrderItem
		if err := rows.Scan(&it.ID, &it.OrderID, &it.MenuItemID, &it.NameEN, &it.NameBN, &it.NameZH, &it.Qty, &it.UnitPrice, &it.Note, &it.Status, &it.ReadyAt); err != nil {
			return err
		}
		byID[it.OrderID].Items = append(byID[it.OrderID].Items, it)
	}
	return rows.Err()
}

func getOrderWhere(ctx context.Context, q database.Querier, where string, args ...any) (*domain.Order, error) {
	o, err := scanOrder(q.QueryRowContext(ctx, `SELECT `+orderCols+orderFrom+` WHERE `+where, args...))
	if err != nil {
		return nil, err
	}
	return o, attachItems(ctx, q, []*domain.Order{o})
}

func GetOrder(ctx context.Context, q database.Querier, branchID, id string) (*domain.Order, error) {
	return getOrderWhere(ctx, q, "o.id = ? AND o.branch_id = ?", id, branchID)
}

func GetOrderByID(ctx context.Context, q database.Querier, id string) (*domain.Order, error) {
	return getOrderWhere(ctx, q, "o.id = ?", id)
}

func GetOrderByPublicID(ctx context.Context, q database.Querier, publicID string) (*domain.Order, error) {
	return getOrderWhere(ctx, q, "o.public_id = ?", publicID)
}

func NextOrderNo(ctx context.Context, q database.Querier, branchID string) (int64, error) {
	var n int64
	err := q.QueryRowContext(ctx, `SELECT COALESCE(MAX(order_no), 1000) + 1 FROM orders WHERE branch_id = ?`, branchID).Scan(&n)
	return n, err
}

func InsertOrder(ctx context.Context, q database.Querier, o *domain.Order) error {
	_, err := q.ExecContext(ctx, `INSERT INTO orders (id, public_id, branch_id, order_no, type, source, status, table_id, created_by, customer_id, guests, lang, note,
	  customer_name, customer_phone, address, delivery_charge, payment_status, payment_method, payment_ref, paid_at, created_at)
	  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		o.ID, o.PublicID, o.BranchID, o.OrderNo, o.Type, o.Source, o.Status, o.TableID, o.CreatedBy, o.CustomerID, o.Guests, o.Lang, o.Note,
		o.CustomerName, o.CustomerPhone, o.Address, o.DeliveryCharge, o.PaymentStatus, o.PaymentMethod, o.PaymentRef, o.PaidAt, o.CreatedAt)
	return err
}

func InsertOrderItem(ctx context.Context, q database.Querier, it *domain.OrderItem) error {
	_, err := q.ExecContext(ctx, `INSERT INTO order_items (id, order_id, menu_item_id, qty, unit_price, note, status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		it.ID, it.OrderID, it.MenuItemID, it.Qty, it.UnitPrice, it.Note, it.Status)
	return err
}

var orderEditable = []string{"status", "rider_id", "promo_code", "discount", "subtotal", "vat", "service_charge", "total", "delivery_charge",
	"payment_status", "payment_method", "payment_ref", "cancel_reason",
	"accepted_at", "started_at", "ready_at", "served_at", "out_at", "delivered_at", "paid_at", "closed_at", "cancelled_at"}

func UpdateOrder(ctx context.Context, q database.Querier, id string, p Patch) error {
	set, args := p.set(orderEditable...)
	if set == "" {
		return nil
	}
	_, err := q.ExecContext(ctx, `UPDATE orders SET `+set+` WHERE id = ?`, append(args, id)...)
	return err
}

func UpdateOrderItem(ctx context.Context, q database.Querier, id string, p Patch) error {
	set, args := p.set("status", "ready_at")
	if set == "" {
		return nil
	}
	_, err := q.ExecContext(ctx, `UPDATE order_items SET `+set+` WHERE id = ?`, append(args, id)...)
	return err
}

func CountOrders(ctx context.Context, q database.Querier, where string, args ...any) (int, error) {
	var n int
	err := q.QueryRowContext(ctx, `SELECT COUNT(*) FROM orders WHERE `+where, args...).Scan(&n)
	return n, err
}
