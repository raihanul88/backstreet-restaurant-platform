package handler

import (
	"net/http"
	"time"

	"github.com/backstreet/backend/internal/auth"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/http/httpx"
	"github.com/backstreet/backend/internal/http/middleware"
	"github.com/backstreet/backend/internal/repository"
	"github.com/backstreet/backend/internal/service"
)

func (h *Handler) setCookie(w http.ResponseWriter, name, value string, exp time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name: name, Value: value, Path: "/", Domain: h.Cfg.CookieDomain, Expires: exp,
		HttpOnly: true, Secure: h.Cfg.CookieSecure, SameSite: http.SameSiteLaxMode,
	})
}

func (h *Handler) clearCookie(w http.ResponseWriter, name string) {
	h.setCookie(w, name, "", time.Unix(0, 0))
}

type staffSession struct {
	Staff  *domain.Staff  `json:"staff"`
	Branch *domain.Branch `json:"branch"`
	Token  string         `json:"token,omitempty"`
}

// POST /auth/login {email, password}
func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Password string }
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	s, err := repository.GetStaffByEmail(r.Context(), h.Svc.DB, in.Email)
	if err != nil || !s.Active || !auth.CheckPassword(s.PasswordHash, in.Password) {
		httpx.Error(w, r, domain.E(http.StatusUnauthorized, "invalid_login"))
		return
	}
	tok, exp, err := h.Iss.Issue(s)
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	b, err := h.branch(r, s.BranchID)
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	h.setCookie(w, middleware.StaffCookie, tok, exp)
	httpx.OK(w, staffSession{Staff: s, Branch: b, Token: tok})
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	h.clearCookie(w, middleware.StaffCookie)
	httpx.NoContent(w)
}

// GET /auth/me — current staff member and their branch
func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	c := middleware.Staff(r)
	s, err := repository.GetStaff(r.Context(), h.Svc.DB, c.Subject)
	if err != nil || !s.Active {
		h.clearCookie(w, middleware.StaffCookie)
		httpx.Error(w, r, domain.ErrUnauthorized)
		return
	}
	b, err := h.branch(r, s.BranchID)
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	httpx.OK(w, staffSession{Staff: s, Branch: b})
}

// POST /auth/password {current, next}
func (h *Handler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	var in struct{ Current, Next string }
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	c := middleware.Staff(r)
	s, err := repository.GetStaff(r.Context(), h.Svc.DB, c.Subject)
	if err != nil || !auth.CheckPassword(s.PasswordHash, in.Current) {
		httpx.Error(w, r, domain.Bad("wrong_password"))
		return
	}
	if len(in.Next) < 8 {
		httpx.Error(w, r, domain.Bad("password_too_short"))
		return
	}
	hash, err := auth.HashPassword(in.Next)
	if err == nil {
		err = repository.UpdateStaff(r.Context(), h.Svc.DB, s.BranchID, s.ID, repository.Patch{"password_hash": hash})
	}
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	httpx.NoContent(w)
}

func (h *Handler) branch(r *http.Request, id string) (*domain.Branch, error) {
	b, err := repository.GetBranch(r.Context(), h.Svc.DB, id)
	if err != nil {
		return nil, err
	}
	b.IsOpen = service.StoreIsOpen(b, h.Svc.Loc, time.Now())
	return b, nil
}
