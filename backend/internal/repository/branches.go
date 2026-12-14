package repository

import (
	"context"
	"encoding/json"

	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
)

const branchCols = `id, name, vat_percent, service_charge_percent, delivery_charge, payments_test_mode,
 wifi_name, wifi_password, special_en, special_bn, special_zh, opening_hours, store_status, closed_message,
 bkash_number, nagad_number, phone, address, facebook_url, popup_on, popup_title, popup_text, popup_code, created_at`

func scanBranch(row interface{ Scan(...any) error }) (*domain.Branch, error) {
	var b domain.Branch
	var hours string
	err := row.Scan(&b.ID, &b.Name, &b.VATPercent, &b.ServiceChargePercent, &b.DeliveryCharge, &b.PaymentsTestMode,
		&b.WifiName, &b.WifiPassword, &b.SpecialEN, &b.SpecialBN, &b.SpecialZH, &hours, &b.StoreStatus, &b.ClosedMessage,
		&b.BkashNumber, &b.NagadNumber, &b.Phone, &b.Address, &b.FacebookURL, &b.PopupOn, &b.PopupTitle, &b.PopupText, &b.PopupCode, &b.CreatedAt)
	if err != nil {
		return nil, notFound(err)
	}
	_ = json.Unmarshal([]byte(hours), &b.OpeningHours)
	if b.OpeningHours == nil {
		b.OpeningHours = domain.OpeningHours{}
	}
	return &b, nil
}

func GetBranch(ctx context.Context, q database.Querier, id string) (*domain.Branch, error) {
	return scanBranch(q.QueryRowContext(ctx, `SELECT `+branchCols+` FROM branches WHERE id = ?`, id))
}

// DefaultBranch is the branch served by the public website (the oldest one), like web_branch() before.
func DefaultBranch(ctx context.Context, q database.Querier) (*domain.Branch, error) {
	return scanBranch(q.QueryRowContext(ctx, `SELECT `+branchCols+` FROM branches ORDER BY created_at LIMIT 1`))
}

func InsertBranch(ctx context.Context, q database.Querier, b *domain.Branch) error {
	_, err := q.ExecContext(ctx, `INSERT INTO branches (id, name, vat_percent, service_charge_percent, delivery_charge, payments_test_mode,
	  opening_hours, store_status, phone, address, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		b.ID, b.Name, b.VATPercent, b.ServiceChargePercent, b.DeliveryCharge, b.PaymentsTestMode,
		toJSON(b.OpeningHours), b.StoreStatus, b.Phone, b.Address, b.CreatedAt)
	return err
}

var branchEditable = []string{"name", "vat_percent", "service_charge_percent", "delivery_charge", "payments_test_mode",
	"wifi_name", "wifi_password", "special_en", "special_bn", "special_zh", "opening_hours", "store_status", "closed_message",
	"bkash_number", "nagad_number", "phone", "address", "facebook_url", "popup_on", "popup_title", "popup_text", "popup_code"}

func UpdateBranch(ctx context.Context, q database.Querier, id string, p Patch) error {
	if h, ok := p["opening_hours"]; ok {
		p["opening_hours"] = toJSON(h)
	}
	set, args := p.set(branchEditable...)
	if set == "" {
		return nil
	}
	_, err := q.ExecContext(ctx, `UPDATE branches SET `+set+` WHERE id = ?`, append(args, id)...)
	return err
}
