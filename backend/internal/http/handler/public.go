package handler

import (
	"net"
	"net/http"
	"strings"
	"time"

	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/http/httpx"
	"github.com/backstreet/backend/internal/http/middleware"
	"github.com/backstreet/backend/internal/repository"
	"github.com/backstreet/backend/internal/service"
	"github.com/go-chi/chi/v5"
)

// ---------- customer website ----------

func (h *Handler) WebMenu(w http.ResponseWriter, r *http.Request) {
	m, err := h.Svc.WebMenu(r.Context())
	respond(w, r, m, err)
}

type promoReq struct {
	Code  string            `json:"code"`
	Items []domain.CartLine `json:"items"`
}

func (h *Handler) WebCheckPromo(w http.ResponseWriter, r *http.Request) {
	var in promoReq
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	bid, err := h.Svc.WebBranchID(r.Context())
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	res, err := h.Svc.CheckCartPromo(r.Context(), bid, in.Code, in.Items)
	respond(w, r, res, err)
}

// POST /public/auth/register {name, email, password}
func (h *Handler) WebRegister(w http.ResponseWriter, r *http.Request) {
	var in struct{ Name, Email, Password string }
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	res, err := h.Svc.Register(r.Context(), in.Name, in.Email, in.Password)
	h.customerSession(w, r, res, err, http.StatusCreated)
}

// POST /public/auth/login {email, password}
func (h *Handler) WebLogin(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Password string }
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	res, err := h.Svc.Login(r.Context(), in.Email, in.Password, clientIP(r))
	h.customerSession(w, r, res, err, http.StatusOK)
}

func (h *Handler) customerSession(w http.ResponseWriter, r *http.Request, res *service.CustomerLogin, err error, status int) {
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	h.setCookie(w, middleware.WebCookie, res.Token, time.Now().Add(h.Cfg.WebSessionTTL))
	httpx.JSON(w, status, map[string]any{"me": res.Me})
}

func (h *Handler) WebLogout(w http.ResponseWriter, r *http.Request) {
	if t := middleware.CustomerToken(r); t != "" {
		_ = h.Svc.Logout(r.Context(), t)
	}
	h.clearCookie(w, middleware.WebCookie)
	httpx.NoContent(w)
}

// GET /public/me — 200 with the customer, or 200 null when not logged in
func (h *Handler) WebMe(w http.ResponseWriter, r *http.Request) {
	id := middleware.CustomerID(r)
	if id == "" {
		httpx.OK(w, nil)
		return
	}
	c, err := repository.GetCustomer(r.Context(), h.Svc.DB, id)
	respond(w, r, c, err)
}

// PATCH /public/me {name, phone, saved_place}
func (h *Handler) WebUpdateMe(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, map[string]kind{"name": kStr, "phone": kNullStr, "saved_place": kNullStr})
	if !ok {
		return
	}
	if ph, ok := p["phone"].(string); ok {
		norm, valid := service.NormPhone(ph)
		if !valid {
			httpx.Error(w, r, domain.Bad("bad_phone"))
			return
		}
		p["phone"] = norm
	}
	id := middleware.CustomerID(r)
	if err := repository.UpdateCustomer(r.Context(), h.Svc.DB, id, p); err != nil {
		httpx.Error(w, r, err)
		return
	}
	c, err := repository.GetCustomer(r.Context(), h.Svc.DB, id)
	respond(w, r, c, err)
}

// POST /public/auth/password {current, next}
func (h *Handler) WebChangePassword(w http.ResponseWriter, r *http.Request) {
	var in struct{ Current, Next string }
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	respondNoContent(w, r, h.Svc.ChangeCustomerPassword(r.Context(), middleware.CustomerID(r), middleware.CustomerToken(r), in.Current, in.Next))
}

func (h *Handler) WebPlaceOrder(w http.ResponseWriter, r *http.Request) {
	var in service.WebOrderInput
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	o, err := h.Svc.PlaceWebOrder(r.Context(), middleware.CustomerID(r), in)
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	httpx.Created(w, map[string]any{"public_id": o.PublicID, "order_no": o.OrderNo})
}

func (h *Handler) WebMyOrders(w http.ResponseWriter, r *http.Request) {
	out, err := h.Svc.MyOrders(r.Context(), middleware.CustomerID(r))
	respond(w, r, out, err)
}

// GET /public/orders/{publicId} — order tracking (works for QR and website orders)
func (h *Handler) OrderStatus(w http.ResponseWriter, r *http.Request) {
	o, err := h.Svc.OrderStatus(r.Context(), chi.URLParam(r, "publicId"))
	respond(w, r, o, err)
}

func (h *Handler) PayTest(w http.ResponseWriter, r *http.Request) {
	var in struct{ Method string }
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	respondNoContent(w, r, h.Svc.PayTest(r.Context(), chi.URLParam(r, "publicId"), in.Method))
}

// ---------- QR table ordering ----------

func (h *Handler) QRMenu(w http.ResponseWriter, r *http.Request) {
	m, err := h.Svc.QRMenu(r.Context(), chi.URLParam(r, "token"))
	respond(w, r, m, err)
}

func (h *Handler) QRCheckPromo(w http.ResponseWriter, r *http.Request) {
	var in promoReq
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	t, err := repository.GetTableByToken(r.Context(), h.Svc.DB, chi.URLParam(r, "token"))
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	res, err := h.Svc.CheckCartPromo(r.Context(), t.BranchID, in.Code, in.Items)
	respond(w, r, res, err)
}

func (h *Handler) QRPlaceOrder(w http.ResponseWriter, r *http.Request) {
	var in service.QROrderInput
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	o, err := h.Svc.PlaceQROrder(r.Context(), chi.URLParam(r, "token"), in)
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	httpx.Created(w, map[string]any{"public_id": o.PublicID, "order_no": o.OrderNo})
}

func (h *Handler) QRRequest(w http.ResponseWriter, r *http.Request) {
	var in struct{ Kind string }
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	respondNoContent(w, r, h.Svc.RequestService(r.Context(), chi.URLParam(r, "token"), in.Kind))
}

func clientIP(r *http.Request) string {
	if f := r.Header.Get("X-Forwarded-For"); f != "" {
		return strings.TrimSpace(strings.Split(f, ",")[0])
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}
