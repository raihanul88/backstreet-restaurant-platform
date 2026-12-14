package repository

import (
	"context"
	"strings"
	"time"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
)

// ---------- customer accounts (website) ----------

const customerCols = `id, email, password_hash, name, phone, saved_place, created_at, last_order_at`

func scanCustomer(row interface{ Scan(...any) error }) (*domain.Customer, error) {
	var c domain.Customer
	if err := row.Scan(&c.ID, &c.Email, &c.PasswordHash, &c.Name, &c.Phone, &c.SavedPlace, &c.CreatedAt, &c.LastOrderAt); err != nil {
		return nil, notFound(err)
	}
	return &c, nil
}

func InsertCustomer(ctx context.Context, q database.Querier, c *domain.Customer) error {
	_, err := q.ExecContext(ctx, `INSERT INTO customers (`+customerCols+`) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		c.ID, strings.ToLower(strings.TrimSpace(c.Email)), c.PasswordHash, c.Name, c.Phone, c.SavedPlace, c.CreatedAt, c.LastOrderAt)
	return err
}

func GetCustomer(ctx context.Context, q database.Querier, id string) (*domain.Customer, error) {
	return scanCustomer(q.QueryRowContext(ctx, `SELECT `+customerCols+` FROM customers WHERE id = ?`, id))
}

func GetCustomerByEmail(ctx context.Context, q database.Querier, email string) (*domain.Customer, error) {
	return scanCustomer(q.QueryRowContext(ctx, `SELECT `+customerCols+` FROM customers WHERE email = ?`, strings.ToLower(strings.TrimSpace(email))))
}

func UpdateCustomer(ctx context.Context, q database.Querier, id string, p Patch) error {
	set, args := p.set("name", "phone", "saved_place", "password_hash", "last_order_at")
	if set == "" {
		return nil
	}
	_, err := q.ExecContext(ctx, `UPDATE customers SET `+set+` WHERE id = ?`, append(args, id)...)
	return err
}

// ---------- sessions ----------

func InsertSession(ctx context.Context, q database.Querier, tokenHash, customerID string, expires time.Time) error {
	_, err := q.ExecContext(ctx, `INSERT INTO customer_sessions (token_hash, customer_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
		tokenHash, customerID, Now(), expires)
	return err
}

// SessionCustomer returns the customer id for a live session token hash.
func SessionCustomer(ctx context.Context, q database.Querier, tokenHash string) (string, error) {
	var id string
	err := q.QueryRowContext(ctx, `SELECT customer_id FROM customer_sessions WHERE token_hash = ? AND expires_at > ?`, tokenHash, Now()).Scan(&id)
	if err != nil {
		return "", notFound(err)
	}
	return id, nil
}

func DeleteSession(ctx context.Context, q database.Querier, tokenHash string) error {
	_, err := q.ExecContext(ctx, `DELETE FROM customer_sessions WHERE token_hash = ?`, tokenHash)
	return err
}

// DeleteOtherSessions logs a customer out everywhere except the given session (after a password change).
func DeleteOtherSessions(ctx context.Context, q database.Querier, customerID, keepHash string) error {
	_, err := q.ExecContext(ctx, `DELETE FROM customer_sessions WHERE customer_id = ? AND token_hash <> ?`, customerID, keepHash)
	return err
}

func PurgeExpired(ctx context.Context, q database.Querier) error {
	_, err := q.ExecContext(ctx, `DELETE FROM customer_sessions WHERE expires_at < ?`, Now())
	return err
}
