// Package http wires routes, middleware and handlers into one http.Handler.
package http

import (
	"fmt"
	"net/http"
	"time"

	"github.com/backstreet/backend/internal/auth"
	"github.com/backstreet/backend/internal/config"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/http/handler"
	"github.com/backstreet/backend/internal/http/httpx"
	mw "github.com/backstreet/backend/internal/http/middleware"
	"github.com/backstreet/backend/internal/service"
	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
)

func NewRouter(cfg config.Config, svc *service.Service, iss *auth.Issuer) http.Handler {
	h := handler.New(svc, iss, cfg)
	r := chi.NewRouter()

	r.Use(chimw.RequestID, chimw.RealIP, mw.Logger, chimw.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   cfg.CORSOrigins,
		AllowedMethods:   []string{"GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           600,
	}))

	r.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) { httpx.OK(w, map[string]string{"status": "ok"}) })
	// The API has no pages of its own; point people who open it in a browser to the website.
	r.Get("/", func(w http.ResponseWriter, _ *http.Request) {
		site := ""
		if len(cfg.CORSOrigins) > 0 {
			site = cfg.CORSOrigins[0]
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprintf(w, `<!doctype html><meta charset="utf-8"><title>Backstreet Rest API</title>
<body style="font:16px system-ui;max-width:560px;margin:60px auto;padding:0 16px;color:#2B1A14;background:#F6EEDC">
<h1 style="color:#8E1B22">Backstreet Rest API is running ✓</h1>
<p>This address is the backend that the website talks to. It has no pages of its own.</p>
<p><b>Customer website:</b> <a href="%[1]s">%[1]s</a><br><b>Staff website:</b> <a href="%[1]s/staff">%[1]s/staff</a></p>
<p style="color:#6E5A4C">Health check: <a href="/healthz">/healthz</a></p></body>`, site)
	})
	r.Handle("/uploads/*", http.StripPrefix("/uploads/", cacheStatic(http.FileServer(http.Dir(cfg.UploadDir)))))

	r.Route("/api/v1", func(r chi.Router) {
		r.Use(chimw.Timeout(30 * time.Second))

		// ---------- public: customer website ----------
		r.Route("/public", func(r chi.Router) {
			r.Use(mw.CustomerAuth(svc.SessionCustomer, false))
			r.Get("/menu", h.WebMenu)
			r.Post("/promo/check", h.WebCheckPromo)
			r.Post("/auth/register", h.WebRegister)
			r.Post("/auth/login", h.WebLogin)
			r.Post("/auth/logout", h.WebLogout)
			r.Get("/me", h.WebMe)
			r.Get("/orders/{publicId}", h.OrderStatus)
			r.Post("/orders/{publicId}/pay-test", h.PayTest)
			r.Group(func(r chi.Router) {
				r.Use(mw.CustomerAuth(svc.SessionCustomer, true))
				r.Patch("/me", h.WebUpdateMe)
				r.Post("/auth/password", h.WebChangePassword)
				r.Get("/orders", h.WebMyOrders)
				r.Post("/orders", h.WebPlaceOrder)
			})
		})

		// ---------- public: QR table menu ----------
		r.Route("/qr/{token}", func(r chi.Router) {
			r.Get("/menu", h.QRMenu)
			r.Post("/promo/check", h.QRCheckPromo)
			r.Post("/orders", h.QRPlaceOrder)
			r.Post("/requests", h.QRRequest)
		})

		// ---------- staff ----------
		r.Post("/auth/login", h.Login)
		r.Post("/auth/logout", h.Logout)

		r.Group(func(r chi.Router) {
			r.Use(mw.StaffAuth(iss))
			r.Get("/auth/me", h.Me)
			r.Post("/auth/password", h.ChangePassword)

			// Everyone (cashier, kitchen, manager)
			r.Get("/orders", h.ListOrders)
			r.Get("/orders/{id}", h.GetOrder)
			r.Patch("/orders/{id}/status", h.SetOrderStatus)
			r.Patch("/order-items/{id}/status", h.SetItemStatus)
			r.Get("/categories", h.ListCategories)
			r.Get("/menu-items", h.ListMenuItems)
			r.Get("/tables", h.ListTables)
			r.Get("/branch", h.GetBranch)

			// Counter (cashier + manager)
			r.Group(func(r chi.Router) {
				r.Use(mw.Require(domain.RoleCashier))
				r.Post("/orders", h.CreateOrder)
				r.Post("/orders/settle", h.Settle)
				r.Post("/orders/promo", h.ApplyPromo)
				r.Post("/orders/{id}/accept", h.AcceptWeb)
				r.Post("/orders/{id}/reject", h.RejectWeb)
				r.Patch("/orders/{id}/rider", h.AssignRider)
				r.Post("/promo/check", h.CheckPromoStaff)
				r.Get("/service-requests", h.ListRequests)
				r.Post("/service-requests/{id}/done", h.CompleteRequest)
				r.Get("/riders", h.ListRiders)
				// cashiers can mark dishes sold out / update stock during service
				r.Patch("/menu-items/{id}", h.UpdateMenuItem)
			})

			// Manager only
			r.Group(func(r chi.Router) {
				r.Use(mw.Require())
				r.Post("/categories", h.CreateCategory)
				r.Patch("/categories/{id}", h.UpdateCategory)
				r.Delete("/categories/{id}", h.DeleteCategory)
				r.Post("/menu-items", h.CreateMenuItem)
				r.Delete("/menu-items/{id}", h.DeleteMenuItem)
				r.Post("/menu-items/{id}/image", h.UploadMenuImage)
				r.Post("/tables", h.CreateTable)
				r.Patch("/tables/{id}", h.UpdateTable)
				r.Delete("/tables/{id}", h.DeleteTable)
				r.Post("/tables/{id}/renew-token", h.RenewTableToken)
				r.Post("/riders", h.CreateRider)
				r.Patch("/riders/{id}", h.UpdateRider)
				r.Patch("/branch", h.UpdateBranch)
				r.Get("/staff", h.ListStaff)
				r.Post("/staff", h.CreateStaff)
				r.Patch("/staff/{id}", h.UpdateStaff)
				r.Get("/promo-codes", h.ListPromos)
				r.Post("/promo-codes", h.CreatePromo)
				r.Patch("/promo-codes/{id}", h.UpdatePromo)
				r.Delete("/promo-codes/{id}", h.DeletePromo)
				r.Get("/reports", h.Report)
			})
		})
	})

	// SSE must not be wrapped by the request timeout, so it lives outside the /api/v1 route group.
	r.With(mw.StaffAuth(iss)).Get("/api/v1/events", h.Events)
	return r
}

func cacheStatic(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		next.ServeHTTP(w, r)
	})
}
