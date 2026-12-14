package handler

import (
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

// GET /orders?status=new,preparing&type=delivery&source=web&since=2026-01-01T00:00:00Z&unpaid=1&limit=100
// With no filters, returns today's open orders plus anything still unpaid.
func (h *Handler) ListOrders(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	f := repository.OrderFilter{BranchID: branchOf(r), Source: q.Get("source"), Unpaid: q.Get("unpaid") == "1", Limit: 300}
	for _, s := range splitCSV(q.Get("status")) {
		f.Statuses = append(f.Statuses, domain.OrderStatus(s))
	}
	for _, t := range splitCSV(q.Get("type")) {
		f.Types = append(f.Types, domain.OrderType(t))
	}
	if s := q.Get("since"); s != "" {
		if t, err := time.Parse(time.RFC3339, s); err == nil {
			f.Since = &t
		}
	} else {
		t := repository.Now().Add(-24 * time.Hour)
		f.Since = &t
	}
	out, err := repository.ListOrders(r.Context(), h.Svc.DB, f)
	respond(w, r, out, err)
}

func (h *Handler) GetOrder(w http.ResponseWriter, r *http.Request) {
	o, err := repository.GetOrder(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"))
	respond(w, r, o, err)
}

type createOrderReq struct {
	Type           domain.OrderType  `json:"type"`
	TableID        *string           `json:"table_id"`
	Guests         *int              `json:"guests"`
	Note           *string           `json:"note"`
	CustomerName   *string           `json:"customer_name"`
	CustomerPhone  *string           `json:"customer_phone"`
	Address        *string           `json:"address"`
	DeliveryCharge *float64          `json:"delivery_charge"`
	Paid           bool              `json:"paid"`
	PaymentMethod  *string           `json:"payment_method"`
	Lang           *string           `json:"lang"`
	Promo          string            `json:"promo"`
	Items          []domain.CartLine `json:"items"`
}

// POST /orders — counter, takeaway or phone/delivery order created by staff (ports pos_create_order).
func (h *Handler) CreateOrder(w http.ResponseWriter, r *http.Request) {
	var in createOrderReq
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	c := middleware.Staff(r)
	b, err := repository.GetBranch(r.Context(), h.Svc.DB, c.BranchID)
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	if in.Type == "" {
		in.Type = domain.TypeDineIn
	}
	if in.Type != domain.TypeDineIn && in.Type != domain.TypeTakeaway && in.Type != domain.TypeDelivery {
		httpx.Error(w, r, domain.Bad("bad_type"))
		return
	}
	if in.PaymentMethod != nil && !domain.PayMethods[*in.PaymentMethod] {
		httpx.Error(w, r, domain.Bad("bad_payment"))
		return
	}
	src, delivery := "pos", 0.0
	if in.Type == domain.TypeDelivery {
		if blank(in.CustomerPhone) || blank(in.Address) {
			httpx.Error(w, r, domain.Bad("delivery_details_required"))
			return
		}
		src, delivery = "phone", b.DeliveryCharge
		if in.DeliveryCharge != nil {
			delivery = *in.DeliveryCharge
		}
	}
	if in.Type != domain.TypeDineIn {
		in.TableID = nil
	}
	if in.TableID != nil && *in.TableID == "" {
		in.TableID = nil
	}
	if in.Paid && in.PaymentMethod == nil {
		cash := "cash"
		in.PaymentMethod = &cash
	}
	o, err := h.Svc.CreateOrder(r.Context(), service.NewOrder{
		BranchID: c.BranchID, Type: in.Type, Source: src, Status: domain.StatusNew, TableID: in.TableID, CreatedBy: &c.Subject,
		Guests: in.Guests, Lang: in.Lang, Note: in.Note, CustomerName: in.CustomerName, CustomerPhone: in.CustomerPhone,
		Address: in.Address, DeliveryCharge: delivery, Paid: in.Paid, PaymentMethod: in.PaymentMethod, Items: in.Items, Promo: in.Promo, MaxQty: 99,
	})
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	httpx.Created(w, o)
}

// PATCH /orders/{id}/status {status, reason}
func (h *Handler) SetOrderStatus(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Status domain.OrderStatus `json:"status"`
		Reason string             `json:"reason"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	// Kitchen staff may only move orders through cooking states.
	if middleware.Staff(r).Role == domain.RoleKitchen && in.Status != domain.StatusPreparing && in.Status != domain.StatusReady && in.Status != domain.StatusServed {
		httpx.Error(w, r, domain.ErrForbidden)
		return
	}
	o, err := h.Svc.SetStatus(r.Context(), branchOf(r), chi.URLParam(r, "id"), in.Status, in.Reason)
	respond(w, r, o, err)
}

// PATCH /order-items/{id}/status {status}
func (h *Handler) SetItemStatus(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Status domain.ItemStatus `json:"status"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	switch in.Status {
	case domain.ItemWaiting, domain.ItemPreparing, domain.ItemReady, domain.ItemServed, domain.ItemCancelled:
	default:
		httpx.Error(w, r, domain.Bad("bad_status"))
		return
	}
	if in.Status == domain.ItemCancelled && middleware.Staff(r).Role == domain.RoleKitchen {
		httpx.Error(w, r, domain.ErrForbidden)
		return
	}
	o, err := h.Svc.SetItemStatus(r.Context(), branchOf(r), chi.URLParam(r, "id"), in.Status)
	respond(w, r, o, err)
}

// PATCH /orders/{id}/rider {rider_id}
func (h *Handler) AssignRider(w http.ResponseWriter, r *http.Request) {
	var in struct {
		RiderID *string `json:"rider_id"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	if in.RiderID != nil && *in.RiderID == "" {
		in.RiderID = nil
	}
	o, err := h.Svc.AssignRider(r.Context(), branchOf(r), chi.URLParam(r, "id"), in.RiderID)
	respond(w, r, o, err)
}

// POST /orders/settle {order_ids, method, ref}
func (h *Handler) Settle(w http.ResponseWriter, r *http.Request) {
	var in struct {
		OrderIDs []string `json:"order_ids"`
		Method   string   `json:"method"`
		Ref      string   `json:"ref"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	n, err := h.Svc.Settle(r.Context(), branchOf(r), in.OrderIDs, in.Method, in.Ref)
	respond(w, r, map[string]int{"settled": n}, err)
}

// POST /orders/promo {order_ids, code} — empty code removes the promo
func (h *Handler) ApplyPromo(w http.ResponseWriter, r *http.Request) {
	var in struct {
		OrderIDs []string `json:"order_ids"`
		Code     string   `json:"code"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	res, err := h.Svc.ApplyPromo(r.Context(), branchOf(r), in.OrderIDs, in.Code)
	respond(w, r, res, err)
}

// POST /orders/{id}/accept {paid}
func (h *Handler) AcceptWeb(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Paid bool `json:"paid"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	o, err := h.Svc.AcceptWeb(r.Context(), branchOf(r), chi.URLParam(r, "id"), in.Paid)
	respond(w, r, o, err)
}

// POST /orders/{id}/reject {reason}
func (h *Handler) RejectWeb(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Reason string `json:"reason"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	o, err := h.Svc.RejectWeb(r.Context(), branchOf(r), chi.URLParam(r, "id"), in.Reason)
	respond(w, r, o, err)
}

// POST /promo/check {code, items} — staff-side cart check
func (h *Handler) CheckPromoStaff(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Code  string            `json:"code"`
		Items []domain.CartLine `json:"items"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Error(w, r, err)
		return
	}
	res, err := h.Svc.CheckCartPromo(r.Context(), branchOf(r), in.Code, in.Items)
	respond(w, r, res, err)
}

// ---------- service requests ----------

func (h *Handler) ListRequests(w http.ResponseWriter, r *http.Request) {
	out, err := repository.ListOpenRequests(r.Context(), h.Svc.DB, branchOf(r))
	respond(w, r, out, err)
}

func (h *Handler) CompleteRequest(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	err := repository.CompleteRequest(r.Context(), h.Svc.DB, branchOf(r), id)
	if err == nil {
		h.Svc.Hub.Publish(branchOf(r), service.EvRequestDone, map[string]string{"id": id})
	}
	respondNoContent(w, r, err)
}

func splitCSV(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

func blank(s *string) bool { return s == nil || strings.TrimSpace(*s) == "" }
