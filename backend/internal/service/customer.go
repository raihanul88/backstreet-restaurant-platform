package service

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"regexp"
	"strings"
	"time"

	"github.com/backstreet/backend/internal/auth"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/repository"
	"github.com/google/uuid"
)

// ---------- customer accounts: email + password ----------

var emailRe = regexp.MustCompile(`^[^@\s]+@[^@\s]+\.[^@\s]+$`)

// Logins are limited to 8 failures per 15 minutes per IP+email pair.
var loginLimiter = newAttemptLimiter(8, 15*time.Minute)

var bdPhone = regexp.MustCompile(`^01[3-9]\d{8}$`)

// NormPhone accepts 01XXXXXXXXX, 8801XXXXXXXXX or +8801XXXXXXXXX and returns 01XXXXXXXXX.
func NormPhone(p string) (string, bool) {
	var d strings.Builder
	for _, r := range p {
		if r >= '0' && r <= '9' {
			d.WriteRune(r)
		}
	}
	s := strings.TrimPrefix(d.String(), "88")
	if len(s) == 10 && s[0] == '1' {
		s = "0" + s
	}
	return s, bdPhone.MatchString(s)
}

func hashSecret(s string) string {
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}

func validPassword(pw string) error {
	if len([]rune(pw)) < 8 {
		return domain.Bad("password_too_short")
	}
	if len(pw) > 72 { // bcrypt only uses the first 72 bytes
		return domain.Bad("password_too_long")
	}
	return nil
}

type CustomerLogin struct {
	Token string           `json:"token"`
	Me    *domain.Customer `json:"me"`
}

// Register creates a customer account and logs it in.
func (s *Service) Register(ctx context.Context, name, email, password string) (*CustomerLogin, error) {
	name = truncate(name, 80)
	email = strings.ToLower(strings.TrimSpace(email))
	if name == "" {
		return nil, domain.Bad("name_required")
	}
	if len(email) > 254 || !emailRe.MatchString(email) {
		return nil, domain.Bad("invalid_email")
	}
	if err := validPassword(password); err != nil {
		return nil, err
	}
	if _, err := repository.GetCustomerByEmail(ctx, s.DB, email); err == nil {
		return nil, domain.Conflict("email_taken")
	}
	hash, err := auth.HashPassword(password)
	if err != nil {
		return nil, err
	}
	c := &domain.Customer{ID: uuid.NewString(), Email: email, PasswordHash: hash, Name: name, CreatedAt: repository.Now()}
	if err := repository.InsertCustomer(ctx, s.DB, c); err != nil {
		return nil, domain.Conflict("email_taken")
	}
	return s.startSession(ctx, c)
}

// Login checks email + password. Unknown email and wrong password return the same error,
// so the form can't be used to find out which emails have accounts.
func (s *Service) Login(ctx context.Context, email, password, ip string) (*CustomerLogin, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	key := ip + "|" + email
	if loginLimiter.Blocked(key) {
		return nil, domain.E(429, "too_many_attempts")
	}
	c, err := repository.GetCustomerByEmail(ctx, s.DB, email)
	if err != nil && err != domain.ErrNotFound {
		return nil, err
	}
	if err != nil || !auth.CheckPassword(c.PasswordHash, password) {
		loginLimiter.Fail(key)
		return nil, domain.E(401, "invalid_login")
	}
	loginLimiter.Reset(key)
	return s.startSession(ctx, c)
}

func (s *Service) startSession(ctx context.Context, c *domain.Customer) (*CustomerLogin, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return nil, err
	}
	token := base64.RawURLEncoding.EncodeToString(b)
	if err := repository.InsertSession(ctx, s.DB, hashSecret(token), c.ID, repository.Now().Add(s.Cfg.WebSessionTTL)); err != nil {
		return nil, err
	}
	return &CustomerLogin{Token: token, Me: c}, nil
}

// SessionCustomer resolves a session token to a customer id ("" if invalid/expired).
func (s *Service) SessionCustomer(ctx context.Context, token string) string {
	if token == "" {
		return ""
	}
	id, err := repository.SessionCustomer(ctx, s.DB, hashSecret(token))
	if err != nil {
		return ""
	}
	return id
}

func (s *Service) Logout(ctx context.Context, token string) error {
	return repository.DeleteSession(ctx, s.DB, hashSecret(token))
}

// ChangeCustomerPassword verifies the current password, sets the new one and signs out other devices.
func (s *Service) ChangeCustomerPassword(ctx context.Context, customerID, token, current, next string) error {
	c, err := repository.GetCustomer(ctx, s.DB, customerID)
	if err != nil {
		return err
	}
	if !auth.CheckPassword(c.PasswordHash, current) {
		return domain.Bad("wrong_password")
	}
	if err := validPassword(next); err != nil {
		return err
	}
	hash, err := auth.HashPassword(next)
	if err != nil {
		return err
	}
	if err := repository.UpdateCustomer(ctx, s.DB, customerID, repository.Patch{"password_hash": hash}); err != nil {
		return err
	}
	return repository.DeleteOtherSessions(ctx, s.DB, customerID, hashSecret(token))
}

// ---------- website ordering ----------

type WebOrderInput struct {
	Items []domain.CartLine `json:"items"`
	Mode  string            `json:"mode"`  // pickup | delivery
	Place string            `json:"place"` // delivery spot on campus
	Note  string            `json:"note"`
	Lang  string            `json:"lang"`
	Promo string            `json:"promo"`
	Pay   string            `json:"pay"` // cash | bkash | nagad
	Trx   string            `json:"trx"`
	Phone string            `json:"phone"` // optional contact number for this order
}

var trxRe = regexp.MustCompile(`^[A-Za-z0-9]{6,20}$`)

// PlaceWebOrder ports web_place_order(): creates a "pending" order the counter must accept.
func (s *Service) PlaceWebOrder(ctx context.Context, customerID string, in WebOrderInput) (*domain.Order, error) {
	b, err := repository.DefaultBranch(ctx, s.DB)
	if err != nil {
		return nil, err
	}
	if !StoreIsOpen(b, s.Loc, time.Now()) {
		return nil, domain.Conflict("store_closed")
	}
	if in.Mode != "pickup" && in.Mode != "delivery" {
		return nil, domain.Bad("bad_mode")
	}
	if in.Mode == "delivery" && len([]rune(strings.TrimSpace(in.Place))) < 3 {
		return nil, domain.Bad("place_required")
	}
	if in.Pay == "" {
		in.Pay = "cash"
	}
	switch in.Pay {
	case "cash":
	case "bkash", "nagad":
		if (in.Pay == "bkash" && b.BkashNumber == nil) || (in.Pay == "nagad" && b.NagadNumber == nil) {
			return nil, domain.Bad("bad_payment")
		}
		if !trxRe.MatchString(strings.TrimSpace(in.Trx)) {
			return nil, domain.Bad("trx_required")
		}
	default:
		return nil, domain.Bad("bad_payment")
	}
	var phone *string
	if p := strings.TrimSpace(in.Phone); p != "" {
		norm, ok := NormPhone(p)
		if !ok {
			return nil, domain.Bad("bad_phone")
		}
		phone = &norm
	}
	if len(in.Items) == 0 {
		return nil, domain.Bad("empty_order")
	}
	if len(in.Items) > 30 {
		return nil, domain.Bad("too_many_items")
	}
	pending, err := repository.CountOrders(ctx, s.DB, "branch_id = ? AND customer_id = ? AND status = 'pending'", b.ID, customerID)
	if err != nil {
		return nil, err
	}
	if pending >= 3 {
		return nil, domain.E(429, "too_many_orders")
	}
	cust, err := repository.GetCustomer(ctx, s.DB, customerID)
	if err != nil {
		return nil, domain.E(401, "login_required")
	}
	profile := repository.Patch{"last_order_at": repository.Now()}
	if phone != nil {
		profile["phone"] = *phone // remember the number for next time
	} else {
		phone = cust.Phone
	}
	typ := domain.TypeTakeaway
	var addr *string
	if in.Mode == "delivery" {
		typ = domain.TypeDelivery
		a := truncate(in.Place, 200) + " (DIU)"
		addr = &a
		profile["saved_place"] = truncate(in.Place, 200)
	}
	pay := in.Pay
	var ref *string
	if pay != "cash" {
		r := strings.ToUpper(strings.TrimSpace(in.Trx))
		ref = &r
	}
	o, err := s.CreateOrder(ctx, NewOrder{
		BranchID: b.ID, Type: typ, Source: "web", Status: domain.StatusPending, Lang: lang(in.Lang), Note: &in.Note,
		CustomerID: &cust.ID, CustomerName: &cust.Name, CustomerPhone: phone, Address: addr, PaymentMethod: &pay, PaymentRef: ref,
		Items: in.Items, Promo: in.Promo, MaxQty: 20, OnlyAvailable: true,
	})
	if err != nil {
		return nil, err
	}
	_ = repository.UpdateCustomer(ctx, s.DB, cust.ID, profile)
	return o, nil
}

// ---------- QR table ordering ----------

type QROrderInput struct {
	Items []domain.CartLine `json:"items"`
	Note  string            `json:"note"`
	Lang  string            `json:"lang"`
	Promo string            `json:"promo"`
}

// PlaceQROrder ports qr_place_order(): a customer at a table orders from their phone.
func (s *Service) PlaceQROrder(ctx context.Context, token string, in QROrderInput) (*domain.Order, error) {
	t, err := repository.GetTableByToken(ctx, s.DB, token)
	if err != nil {
		return nil, err
	}
	b, err := repository.GetBranch(ctx, s.DB, t.BranchID)
	if err != nil {
		return nil, err
	}
	if !StoreIsOpen(b, s.Loc, time.Now()) {
		return nil, domain.Conflict("store_closed")
	}
	if len(in.Items) == 0 {
		return nil, domain.Bad("empty_order")
	}
	if len(in.Items) > 30 {
		return nil, domain.Bad("too_many_items")
	}
	recent, err := repository.CountOrders(ctx, s.DB, "table_id = ? AND status IN ('new','pending') AND created_at > ?", t.ID, repository.Now().Add(-10*time.Minute))
	if err != nil {
		return nil, err
	}
	if recent >= 5 {
		return nil, domain.E(429, "too_many_orders")
	}
	return s.CreateOrder(ctx, NewOrder{
		BranchID: t.BranchID, Type: domain.TypeDineIn, Source: "qr", Status: domain.StatusNew, TableID: &t.ID,
		Lang: lang(in.Lang), Note: &in.Note, Items: in.Items, Promo: in.Promo, MaxQty: 20, OnlyAvailable: true,
	})
}

// RequestService ports qr_request(): "call waiter" / "ask for the bill", de-duplicated for 3 minutes.
func (s *Service) RequestService(ctx context.Context, token, kind string) error {
	if kind != "waiter" && kind != "bill" {
		return domain.Bad("bad_kind")
	}
	t, err := repository.GetTableByToken(ctx, s.DB, token)
	if err != nil {
		return err
	}
	dup, err := repository.RecentOpenRequestExists(ctx, s.DB, t.ID, kind, repository.Now().Add(-3*time.Minute))
	if err != nil || dup {
		return err
	}
	r := &domain.ServiceRequest{ID: uuid.NewString(), BranchID: t.BranchID, TableID: t.ID, TableNumber: t.Number, Kind: kind, CreatedAt: repository.Now()}
	if err := repository.InsertRequest(ctx, s.DB, r); err != nil {
		return err
	}
	s.Hub.Publish(t.BranchID, EvRequestCreated, r)
	return nil
}

func lang(l string) *string {
	switch l {
	case "en", "bn", "zh":
	default:
		l = "en"
	}
	return &l
}
