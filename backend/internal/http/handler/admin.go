package handler

import (
	"net/http"
	"strings"
	"time"

	"github.com/backstreet/backend/internal/auth"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/http/httpx"
	"github.com/backstreet/backend/internal/http/middleware"
	"github.com/backstreet/backend/internal/repository"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

// ---------- dining tables ----------

func (h *Handler) ListTables(w http.ResponseWriter, r *http.Request) {
	out, err := repository.ListTables(r.Context(), h.Svc.DB, branchOf(r))
	respond(w, r, out, err)
}

func (h *Handler) CreateTable(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, map[string]kind{"number": kInt, "seats": kInt})
	if !ok {
		return
	}
	t := &domain.DiningTable{ID: uuid.NewString(), BranchID: branchOf(r), Seats: 4, QRToken: newToken()}
	if n := intPtr(p, "number"); n != nil && *n > 0 {
		t.Number = *n
	} else {
		existing, err := repository.ListTables(r.Context(), h.Svc.DB, t.BranchID)
		if err != nil {
			httpx.Error(w, r, err)
			return
		}
		for _, e := range existing {
			if e.Number >= t.Number {
				t.Number = e.Number + 1
			}
		}
		if t.Number == 0 {
			t.Number = 1
		}
	}
	if s := intPtr(p, "seats"); s != nil {
		t.Seats = *s
	}
	if err := repository.InsertTable(r.Context(), h.Svc.DB, t); err != nil {
		httpx.Error(w, r, domain.Conflict("table_exists"))
		return
	}
	httpx.Created(w, t)
}

func (h *Handler) UpdateTable(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, map[string]kind{"number": kInt, "seats": kInt})
	if !ok {
		return
	}
	respondNoContent(w, r, repository.UpdateTable(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"), p))
}

// POST /tables/{id}/renew-token — invalidates printed QR codes for that table
func (h *Handler) RenewTableToken(w http.ResponseWriter, r *http.Request) {
	tok := newToken()
	err := repository.UpdateTable(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"), repository.Patch{"qr_token": tok})
	respond(w, r, map[string]string{"qr_token": tok}, err)
}

func (h *Handler) DeleteTable(w http.ResponseWriter, r *http.Request) {
	respondNoContent(w, r, repository.DeleteTable(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id")))
}

func newToken() string { return strings.ReplaceAll(uuid.NewString(), "-", "") }

// ---------- riders ----------

func (h *Handler) ListRiders(w http.ResponseWriter, r *http.Request) {
	out, err := repository.ListRiders(r.Context(), h.Svc.DB, branchOf(r), r.URL.Query().Get("active") == "1")
	respond(w, r, out, err)
}

var riderSchema = map[string]kind{"name": kStr, "phone": kNullStr, "active": kBool}

func (h *Handler) CreateRider(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, riderSchema)
	if !ok {
		return
	}
	rd := &domain.Rider{ID: uuid.NewString(), BranchID: branchOf(r), Name: str(p, "name"), Phone: strPtr(p, "phone"), Active: true, CreatedAt: repository.Now()}
	if rd.Name == "" {
		httpx.Error(w, r, domain.Bad("name_required"))
		return
	}
	if err := repository.InsertRider(r.Context(), h.Svc.DB, rd); err != nil {
		httpx.Error(w, r, err)
		return
	}
	httpx.Created(w, rd)
}

func (h *Handler) UpdateRider(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, riderSchema)
	if !ok {
		return
	}
	respondNoContent(w, r, repository.UpdateRider(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"), p))
}

// ---------- branch settings ----------

var branchSchema = map[string]kind{
	"name": kStr, "vat_percent": kNum, "service_charge_percent": kNum, "delivery_charge": kNum, "payments_test_mode": kBool,
	"wifi_name": kNullStr, "wifi_password": kNullStr, "special_en": kNullStr, "special_bn": kNullStr, "special_zh": kNullStr,
	"opening_hours": kAny, "store_status": kStr, "closed_message": kNullStr, "bkash_number": kNullStr, "nagad_number": kNullStr,
	"phone": kNullStr, "address": kNullStr, "facebook_url": kNullStr, "popup_on": kBool, "popup_title": kNullStr, "popup_text": kNullStr, "popup_code": kNullStr,
}

func (h *Handler) GetBranch(w http.ResponseWriter, r *http.Request) {
	b, err := h.branch(r, branchOf(r))
	respond(w, r, b, err)
}

func (h *Handler) UpdateBranch(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, branchSchema)
	if !ok {
		return
	}
	if s, ok := p["store_status"].(string); ok && s != "auto" && s != "open" && s != "closed" {
		httpx.Error(w, r, domain.Bad("invalid_store_status"))
		return
	}
	if v, ok := p["opening_hours"]; ok {
		hours, err := parseHours(v)
		if err != nil {
			httpx.Error(w, r, err)
			return
		}
		p["opening_hours"] = hours
	}
	if err := repository.UpdateBranch(r.Context(), h.Svc.DB, branchOf(r), p); err != nil {
		httpx.Error(w, r, err)
		return
	}
	b, err := h.branch(r, branchOf(r))
	respond(w, r, b, err)
}

func parseHours(v any) (domain.OpeningHours, error) {
	m, ok := v.(map[string]any)
	if !ok {
		return nil, domain.Bad("invalid_opening_hours")
	}
	out := domain.OpeningHours{}
	for _, d := range []string{"mon", "tue", "wed", "thu", "fri", "sat", "sun"} {
		day, ok := m[d].(map[string]any)
		if !ok {
			out[d] = domain.DayHours{Closed: true}
			continue
		}
		open, _ := day["open"].(string)
		cl, _ := day["close"].(string)
		closed, _ := day["closed"].(bool)
		for _, t := range []string{open, cl} {
			if _, err := time.Parse("15:04", t); err != nil && !closed {
				return nil, domain.Bad("invalid_opening_hours")
			}
		}
		out[d] = domain.DayHours{Open: open, Close: cl, Closed: closed}
	}
	return out, nil
}

// ---------- staff accounts (manager only) ----------

func (h *Handler) ListStaff(w http.ResponseWriter, r *http.Request) {
	out, err := repository.ListStaff(r.Context(), h.Svc.DB, branchOf(r))
	respond(w, r, out, err)
}

var staffSchema = map[string]kind{"email": kStr, "full_name": kStr, "role": kStr, "active": kBool, "password": kStr}

func (h *Handler) CreateStaff(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, staffSchema)
	if !ok {
		return
	}
	role := domain.Role(str(p, "role"))
	if role != domain.RoleCashier && role != domain.RoleKitchen && role != domain.RoleManager {
		httpx.Error(w, r, domain.Bad("invalid_role"))
		return
	}
	if !strings.Contains(str(p, "email"), "@") || str(p, "full_name") == "" {
		httpx.Error(w, r, domain.Bad("invalid_staff"))
		return
	}
	if len(str(p, "password")) < 8 {
		httpx.Error(w, r, domain.Bad("password_too_short"))
		return
	}
	hash, err := auth.HashPassword(str(p, "password"))
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	s := &domain.Staff{ID: uuid.NewString(), BranchID: branchOf(r), Email: str(p, "email"), PasswordHash: hash,
		FullName: str(p, "full_name"), Role: role, Active: true, CreatedAt: repository.Now()}
	if err := repository.InsertStaff(r.Context(), h.Svc.DB, s); err != nil {
		httpx.Error(w, r, domain.Conflict("email_taken"))
		return
	}
	httpx.Created(w, s)
}

func (h *Handler) UpdateStaff(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, staffSchema)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if id == middleware.Staff(r).Subject {
		if a, ok := p["active"].(bool); ok && !a {
			httpx.Error(w, r, domain.Bad("cannot_disable_self"))
			return
		}
		delete(p, "role") // a manager can't demote themselves and lock everyone out
	}
	if role, ok := p["role"].(string); ok && role != "cashier" && role != "kitchen" && role != "manager" {
		httpx.Error(w, r, domain.Bad("invalid_role"))
		return
	}
	if pw, ok := p["password"].(string); ok {
		if len(pw) < 8 {
			httpx.Error(w, r, domain.Bad("password_too_short"))
			return
		}
		hash, err := auth.HashPassword(pw)
		if err != nil {
			httpx.Error(w, r, err)
			return
		}
		p["password_hash"] = hash
		delete(p, "password")
	}
	if e, ok := p["email"].(string); ok {
		p["email"] = strings.ToLower(e)
	}
	respondNoContent(w, r, repository.UpdateStaff(r.Context(), h.Svc.DB, branchOf(r), id, p))
}

// ---------- promo codes ----------

var promoSchema = map[string]kind{
	"code": kStr, "kind": kStr, "value": kNum, "min_order": kNum, "max_discount": kNullNum, "max_uses": kNullInt,
	"starts_at": kNullTime, "ends_at": kNullTime, "active": kBool, "show_on_web": kBool, "item_ids": kStrs, "note": kNullStr,
}

func (h *Handler) ListPromos(w http.ResponseWriter, r *http.Request) {
	out, err := repository.ListPromos(r.Context(), h.Svc.DB, branchOf(r))
	respond(w, r, out, err)
}

func (h *Handler) CreatePromo(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, promoSchema)
	if !ok {
		return
	}
	pc := &domain.PromoCode{ID: uuid.NewString(), BranchID: branchOf(r), Code: str(p, "code"), Kind: str(p, "kind"),
		MaxDiscount: numPtr(p, "max_discount"), MaxUses: intPtr(p, "max_uses"), StartsAt: timePtr(p, "starts_at"), EndsAt: timePtr(p, "ends_at"),
		Active: true, Note: strPtr(p, "note"), ItemIDs: []string{}, CreatedAt: repository.Now()}
	if pc.Code == "" || (pc.Kind != "percent" && pc.Kind != "flat") {
		httpx.Error(w, r, domain.Bad("invalid_promo"))
		return
	}
	if v := numPtr(p, "value"); v != nil && *v > 0 {
		pc.Value = *v
	} else {
		httpx.Error(w, r, domain.Bad("invalid_value"))
		return
	}
	if pc.Kind == "percent" && pc.Value > 100 {
		httpx.Error(w, r, domain.Bad("invalid_value"))
		return
	}
	if v := numPtr(p, "min_order"); v != nil {
		pc.MinOrder = *v
	}
	if v, ok := p["active"].(bool); ok {
		pc.Active = v
	}
	if v, ok := p["show_on_web"].(bool); ok {
		pc.ShowOnWeb = v
	}
	if v, ok := p["item_ids"].([]string); ok {
		pc.ItemIDs = v
	}
	if err := repository.InsertPromo(r.Context(), h.Svc.DB, pc); err != nil {
		httpx.Error(w, r, domain.Conflict("code_taken"))
		return
	}
	h.menuChanged(r)
	httpx.Created(w, pc)
}

func (h *Handler) UpdatePromo(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, promoSchema)
	if !ok {
		return
	}
	if k, ok := p["kind"].(string); ok && k != "percent" && k != "flat" {
		httpx.Error(w, r, domain.Bad("invalid_promo"))
		return
	}
	err := repository.UpdatePromo(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"), p)
	h.menuChanged(r)
	respondNoContent(w, r, err)
}

func (h *Handler) DeletePromo(w http.ResponseWriter, r *http.Request) {
	err := repository.DeletePromo(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"))
	h.menuChanged(r)
	respondNoContent(w, r, err)
}

// ---------- reports ----------

// GET /reports?from=2026-11-01&to=2026-11-22 (dates in restaurant time, "to" inclusive)
func (h *Handler) Report(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	now := time.Now().In(h.Svc.Loc)
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, h.Svc.Loc)
	from, to := today, today
	if t, err := time.ParseInLocation("2006-01-02", q.Get("from"), h.Svc.Loc); err == nil {
		from = t
	}
	if t, err := time.ParseInLocation("2006-01-02", q.Get("to"), h.Svc.Loc); err == nil {
		to = t
	}
	if to.Before(from) {
		from, to = to, from
	}
	if to.Sub(from) > 366*24*time.Hour {
		httpx.Error(w, r, domain.Bad("range_too_long"))
		return
	}
	rep, err := h.Svc.BuildReport(r.Context(), branchOf(r), from.UTC(), to.AddDate(0, 0, 1).UTC())
	respond(w, r, rep, err)
}
