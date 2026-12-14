package repository

import (
	"context"
	"strings"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
)

const staffCols = `id, branch_id, email, password_hash, full_name, role, active, created_at`

func scanStaff(row interface{ Scan(...any) error }) (*domain.Staff, error) {
	var s domain.Staff
	if err := row.Scan(&s.ID, &s.BranchID, &s.Email, &s.PasswordHash, &s.FullName, &s.Role, &s.Active, &s.CreatedAt); err != nil {
		return nil, notFound(err)
	}
	return &s, nil
}

func GetStaff(ctx context.Context, q database.Querier, id string) (*domain.Staff, error) {
	return scanStaff(q.QueryRowContext(ctx, `SELECT `+staffCols+` FROM staff WHERE id = ?`, id))
}

func GetStaffByEmail(ctx context.Context, q database.Querier, email string) (*domain.Staff, error) {
	return scanStaff(q.QueryRowContext(ctx, `SELECT `+staffCols+` FROM staff WHERE email = ?`, strings.ToLower(strings.TrimSpace(email))))
}

func ListStaff(ctx context.Context, q database.Querier, branchID string) ([]domain.Staff, error) {
	rows, err := q.QueryContext(ctx, `SELECT `+staffCols+` FROM staff WHERE branch_id = ? ORDER BY full_name`, branchID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.Staff{}
	for rows.Next() {
		s, err := scanStaff(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *s)
	}
	return out, rows.Err()
}

func CountStaff(ctx context.Context, q database.Querier) (int, error) {
	var n int
	err := q.QueryRowContext(ctx, `SELECT COUNT(*) FROM staff`).Scan(&n)
	return n, err
}

func InsertStaff(ctx context.Context, q database.Querier, s *domain.Staff) error {
	_, err := q.ExecContext(ctx, `INSERT INTO staff (`+staffCols+`) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		s.ID, s.BranchID, strings.ToLower(strings.TrimSpace(s.Email)), s.PasswordHash, s.FullName, s.Role, s.Active, s.CreatedAt)
	return err
}

func UpdateStaff(ctx context.Context, q database.Querier, branchID, id string, p Patch) error {
	set, args := p.set("full_name", "role", "active", "password_hash", "email")
	if set == "" {
		return nil
	}
	res, err := q.ExecContext(ctx, `UPDATE staff SET `+set+` WHERE id = ? AND branch_id = ?`, append(args, id, branchID)...)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return domain.ErrNotFound
	}
	return nil
}
