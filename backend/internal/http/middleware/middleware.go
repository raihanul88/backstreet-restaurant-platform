// Package middleware provides authentication, role checks and request logging.
package middleware

import (
	"context"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/backstreet/backend/internal/auth"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/http/httpx"
	chimw "github.com/go-chi/chi/v5/middleware"
)

const (
	StaffCookie = "bs_staff"
	WebCookie   = "bs_web"
)

type ctxKey int

const (
	staffKey ctxKey = iota
	customerKey
)

// StaffAuth requires a valid staff JWT from the bs_staff cookie or an "Authorization: Bearer" header.
func StaffAuth(iss *auth.Issuer) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			tok := bearer(r)
			if tok == "" {
				if c, err := r.Cookie(StaffCookie); err == nil {
					tok = c.Value
				}
			}
			claims, err := iss.Parse(tok)
			if tok == "" || err != nil {
				httpx.Error(w, r, domain.ErrUnauthorized)
				return
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), staffKey, claims)))
		})
	}
}

// Require allows only the listed roles (managers are always allowed).
func Require(roles ...domain.Role) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			c := Staff(r)
			if c == nil {
				httpx.Error(w, r, domain.ErrUnauthorized)
				return
			}
			if c.Role == domain.RoleManager {
				next.ServeHTTP(w, r)
				return
			}
			for _, role := range roles {
				if c.Role == role {
					next.ServeHTTP(w, r)
					return
				}
			}
			httpx.Error(w, r, domain.ErrForbidden)
		})
	}
}

func Staff(r *http.Request) *auth.Claims {
	c, _ := r.Context().Value(staffKey).(*auth.Claims)
	return c
}

// CustomerToken returns the website session token from the bs_web cookie or bearer header.
func CustomerToken(r *http.Request) string {
	if t := bearer(r); t != "" {
		return t
	}
	if c, err := r.Cookie(WebCookie); err == nil {
		return c.Value
	}
	return ""
}

// CustomerAuth resolves the customer session; when required is true, missing sessions get 401.
func CustomerAuth(resolve func(ctx context.Context, token string) string, required bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			id := resolve(r.Context(), CustomerToken(r))
			if id == "" && required {
				httpx.Error(w, r, domain.E(http.StatusUnauthorized, "login_required"))
				return
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), customerKey, id)))
		})
	}
}

// CustomerID is the logged-in website customer ("" when anonymous).
func CustomerID(r *http.Request) string {
	id, _ := r.Context().Value(customerKey).(string)
	return id
}

func bearer(r *http.Request) string {
	h := r.Header.Get("Authorization")
	if strings.HasPrefix(h, "Bearer ") {
		return strings.TrimSpace(h[7:])
	}
	return ""
}

// Logger logs one structured line per request.
func Logger(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		ww := chimw.NewWrapResponseWriter(w, r.ProtoMajor)
		next.ServeHTTP(ww, r)
		if r.URL.Path == "/api/v1/events" {
			return
		}
		slog.Info("http", "method", r.Method, "path", r.URL.Path, "status", ww.Status(), "ms", time.Since(start).Milliseconds())
	})
}
