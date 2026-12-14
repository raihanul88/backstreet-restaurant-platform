package handler

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/http/httpx"
	"github.com/backstreet/backend/internal/repository"
	"github.com/backstreet/backend/internal/service"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

// ---------- categories ----------

var categorySchema = map[string]kind{"name_en": kStr, "name_bn": kStr, "name_zh": kStr, "sort_order": kInt}

func (h *Handler) ListCategories(w http.ResponseWriter, r *http.Request) {
	out, err := repository.ListCategories(r.Context(), h.Svc.DB, branchOf(r))
	respond(w, r, out, err)
}

func (h *Handler) CreateCategory(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, categorySchema)
	if !ok {
		return
	}
	c := &domain.Category{ID: uuid.NewString(), BranchID: branchOf(r), NameEN: str(p, "name_en"), NameBN: str(p, "name_bn"), NameZH: str(p, "name_zh")}
	if c.NameEN == "" {
		httpx.Error(w, r, domain.Bad("name_required"))
		return
	}
	fillNames(&c.NameEN, &c.NameBN, &c.NameZH)
	if v := intPtr(p, "sort_order"); v != nil {
		c.SortOrder = *v
	}
	if err := repository.InsertCategory(r.Context(), h.Svc.DB, c); err != nil {
		httpx.Error(w, r, err)
		return
	}
	h.menuChanged(r)
	httpx.Created(w, c)
}

func (h *Handler) UpdateCategory(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, categorySchema)
	if !ok {
		return
	}
	err := repository.UpdateCategory(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"), p)
	h.menuChanged(r)
	respondNoContent(w, r, err)
}

func (h *Handler) DeleteCategory(w http.ResponseWriter, r *http.Request) {
	err := repository.DeleteCategory(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"))
	h.menuChanged(r)
	respondNoContent(w, r, err)
}

// ---------- menu items ----------

var menuSchema = map[string]kind{
	"category_id": kNullStr, "name_en": kStr, "name_bn": kStr, "name_zh": kStr,
	"description_en": kNullStr, "description_bn": kNullStr, "description_zh": kNullStr,
	"price": kNum, "old_price": kNullNum, "is_available": kBool, "featured": kBool,
	"image_url": kNullStr, "stock_qty": kNullInt, "low_stock_at": kInt, "sort_order": kInt,
}

func (h *Handler) ListMenuItems(w http.ResponseWriter, r *http.Request) {
	out, err := repository.ListMenuItems(r.Context(), h.Svc.DB, branchOf(r))
	respond(w, r, out, err)
}

func (h *Handler) CreateMenuItem(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, menuSchema)
	if !ok {
		return
	}
	m := &domain.MenuItem{
		ID: uuid.NewString(), BranchID: branchOf(r), CategoryID: strPtr(p, "category_id"),
		NameEN: str(p, "name_en"), NameBN: str(p, "name_bn"), NameZH: str(p, "name_zh"),
		DescriptionEN: strPtr(p, "description_en"), DescriptionBN: strPtr(p, "description_bn"), DescriptionZH: strPtr(p, "description_zh"),
		OldPrice: numPtr(p, "old_price"), IsAvailable: true, StockQty: intPtr(p, "stock_qty"), LowStockAt: 5, CreatedAt: repository.Now(),
	}
	if m.NameEN == "" {
		httpx.Error(w, r, domain.Bad("name_required"))
		return
	}
	fillNames(&m.NameEN, &m.NameBN, &m.NameZH)
	if v := numPtr(p, "price"); v != nil {
		m.Price = *v
	} else {
		httpx.Error(w, r, domain.Bad("price_required"))
		return
	}
	if v, ok := p["is_available"].(bool); ok {
		m.IsAvailable = v
	}
	if v, ok := p["featured"].(bool); ok {
		m.Featured = v
	}
	if v := intPtr(p, "low_stock_at"); v != nil {
		m.LowStockAt = *v
	}
	if v := intPtr(p, "sort_order"); v != nil {
		m.SortOrder = *v
	}
	if err := repository.InsertMenuItem(r.Context(), h.Svc.DB, m); err != nil {
		httpx.Error(w, r, err)
		return
	}
	h.menuChanged(r)
	httpx.Created(w, m)
}

func (h *Handler) UpdateMenuItem(w http.ResponseWriter, r *http.Request) {
	p, ok := h.patch(w, r, menuSchema)
	if !ok {
		return
	}
	// Setting stock above zero makes a sold-out dish available again (like the old Menu page).
	if q, ok := p["stock_qty"].(int); ok {
		if _, set := p["is_available"]; !set {
			p["is_available"] = q > 0
		}
	}
	id := chi.URLParam(r, "id")
	if err := repository.UpdateMenuItem(r.Context(), h.Svc.DB, branchOf(r), id, p); err != nil {
		httpx.Error(w, r, err)
		return
	}
	h.menuChanged(r)
	m, err := repository.GetMenuItem(r.Context(), h.Svc.DB, branchOf(r), id)
	respond(w, r, m, err)
}

func (h *Handler) DeleteMenuItem(w http.ResponseWriter, r *http.Request) {
	err := repository.DeleteMenuItem(r.Context(), h.Svc.DB, branchOf(r), chi.URLParam(r, "id"))
	h.menuChanged(r)
	respondNoContent(w, r, err)
}

var imageTypes = map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

// POST /menu-items/{id}/image (multipart "file", max 5 MB). Stored on local disk under UPLOAD_DIR;
// swap for S3/R2 later by changing only this function.
func (h *Handler) UploadMenuImage(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if _, err := repository.GetMenuItem(r.Context(), h.Svc.DB, branchOf(r), id); err != nil {
		httpx.Error(w, r, err)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 5<<20)
	f, _, err := r.FormFile("file")
	if err != nil {
		httpx.Error(w, r, domain.Bad("file_required"))
		return
	}
	defer f.Close()
	data, err := io.ReadAll(f)
	if err != nil {
		httpx.Error(w, r, domain.Bad("file_too_large"))
		return
	}
	ext, ok := imageTypes[http.DetectContentType(data)]
	if !ok {
		httpx.Error(w, r, domain.Bad("unsupported_image"))
		return
	}
	dir := filepath.Join(h.Cfg.UploadDir, "menu")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		httpx.Error(w, r, err)
		return
	}
	name := id + "-" + strings.ReplaceAll(uuid.NewString(), "-", "")[:8] + ext
	if err := os.WriteFile(filepath.Join(dir, name), data, 0o644); err != nil {
		httpx.Error(w, r, err)
		return
	}
	url := h.Cfg.PublicURL + "/uploads/menu/" + name
	if err := repository.UpdateMenuItem(r.Context(), h.Svc.DB, branchOf(r), id, repository.Patch{"image_url": url}); err != nil {
		httpx.Error(w, r, err)
		return
	}
	h.menuChanged(r)
	httpx.OK(w, map[string]string{"image_url": url})
}

func (h *Handler) menuChanged(r *http.Request) {
	h.Svc.Hub.Publish(branchOf(r), service.EvMenuUpdated, nil)
}

// fillNames copies the English name into empty Bangla/Chinese names.
func fillNames(en, bn, zh *string) {
	if *bn == "" {
		*bn = *en
	}
	if *zh == "" {
		*zh = *en
	}
}

// ---------- shared ----------

func (h *Handler) patch(w http.ResponseWriter, r *http.Request, schema map[string]kind) (repository.Patch, bool) {
	m, err := httpx.DecodeMap(r)
	if err == nil {
		var p repository.Patch
		if p, err = cleanPatch(m, schema); err == nil {
			return p, true
		}
	}
	httpx.Error(w, r, err)
	return nil, false
}

func respond(w http.ResponseWriter, r *http.Request, v any, err error) {
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	httpx.OK(w, v)
}

func respondNoContent(w http.ResponseWriter, r *http.Request, err error) {
	if err != nil {
		httpx.Error(w, r, err)
		return
	}
	httpx.NoContent(w)
}
