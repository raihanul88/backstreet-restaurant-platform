package repository

import (
	"context"
	"time"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
)

// ---------- dining tables ----------

func ListTables(ctx context.Context, q database.Querier, branchID string) ([]domain.DiningTable, error) {
	rows, err := q.QueryContext(ctx, `SELECT id, branch_id, number, seats, qr_token FROM dining_tables WHERE branch_id = ? ORDER BY number`, branchID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.DiningTable{}
	for rows.Next() {
		var t domain.DiningTable
		if err := rows.Scan(&t.ID, &t.BranchID, &t.Number, &t.Seats, &t.QRToken); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

func GetTableByToken(ctx context.Context, q database.Querier, token string) (*domain.DiningTable, error) {
	var t domain.DiningTable
	err := q.QueryRowContext(ctx, `SELECT id, branch_id, number, seats, qr_token FROM dining_tables WHERE qr_token = ?`, token).
		Scan(&t.ID, &t.BranchID, &t.Number, &t.Seats, &t.QRToken)
	if err != nil {
		if notFound(err) == domain.ErrNotFound {
			return nil, domain.E(404, "invalid_table")
		}
		return nil, err
	}
	return &t, nil
}

func InsertTable(ctx context.Context, q database.Querier, t *domain.DiningTable) error {
	_, err := q.ExecContext(ctx, `INSERT INTO dining_tables (id, branch_id, number, seats, qr_token) VALUES (?, ?, ?, ?, ?)`,
		t.ID, t.BranchID, t.Number, t.Seats, t.QRToken)
	return err
}

func UpdateTable(ctx context.Context, q database.Querier, branchID, id string, p Patch) error {
	return updateScoped(ctx, q, "dining_tables", branchID, id, p, "number", "seats", "qr_token")
}

func DeleteTable(ctx context.Context, q database.Querier, branchID, id string) error {
	return deleteScoped(ctx, q, "dining_tables", branchID, id)
}

// ---------- riders ----------

func ListRiders(ctx context.Context, q database.Querier, branchID string, activeOnly bool) ([]domain.Rider, error) {
	query := `SELECT id, branch_id, name, phone, active, created_at FROM riders WHERE branch_id = ?`
	if activeOnly {
		query += ` AND active = ?`
	}
	query += ` ORDER BY name`
	args := []any{branchID}
	if activeOnly {
		args = append(args, true)
	}
	rows, err := q.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.Rider{}
	for rows.Next() {
		var r domain.Rider
		if err := rows.Scan(&r.ID, &r.BranchID, &r.Name, &r.Phone, &r.Active, &r.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func InsertRider(ctx context.Context, q database.Querier, r *domain.Rider) error {
	_, err := q.ExecContext(ctx, `INSERT INTO riders (id, branch_id, name, phone, active, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
		r.ID, r.BranchID, r.Name, r.Phone, r.Active, r.CreatedAt)
	return err
}

func UpdateRider(ctx context.Context, q database.Querier, branchID, id string, p Patch) error {
	return updateScoped(ctx, q, "riders", branchID, id, p, "name", "phone", "active")
}

// ---------- service requests (call waiter / ask for bill) ----------

func ListOpenRequests(ctx context.Context, q database.Querier, branchID string) ([]domain.ServiceRequest, error) {
	rows, err := q.QueryContext(ctx, `SELECT r.id, r.branch_id, r.table_id, t.number, r.kind, r.created_at, r.done_at
	 FROM service_requests r JOIN dining_tables t ON t.id = r.table_id
	 WHERE r.branch_id = ? AND r.done_at IS NULL ORDER BY r.created_at`, branchID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.ServiceRequest{}
	for rows.Next() {
		var r domain.ServiceRequest
		if err := rows.Scan(&r.ID, &r.BranchID, &r.TableID, &r.TableNumber, &r.Kind, &r.CreatedAt, &r.DoneAt); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func RecentOpenRequestExists(ctx context.Context, q database.Querier, tableID, kind string, since time.Time) (bool, error) {
	var n int
	err := q.QueryRowContext(ctx, `SELECT COUNT(*) FROM service_requests WHERE table_id = ? AND kind = ? AND done_at IS NULL AND created_at > ?`,
		tableID, kind, since).Scan(&n)
	return n > 0, err
}

func InsertRequest(ctx context.Context, q database.Querier, r *domain.ServiceRequest) error {
	_, err := q.ExecContext(ctx, `INSERT INTO service_requests (id, branch_id, table_id, kind, created_at) VALUES (?, ?, ?, ?, ?)`,
		r.ID, r.BranchID, r.TableID, r.Kind, r.CreatedAt)
	return err
}

func CompleteRequest(ctx context.Context, q database.Querier, branchID, id string) error {
	return updateScoped(ctx, q, "service_requests", branchID, id, Patch{"done_at": Now()}, "done_at")
}
