// Package httpx contains small JSON request/response helpers shared by all handlers.
package httpx

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"

	"github.com/backstreet/backend/internal/domain"
)

func JSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if v != nil {
		_ = json.NewEncoder(w).Encode(v)
	}
}

func OK(w http.ResponseWriter, v any)      { JSON(w, http.StatusOK, v) }
func Created(w http.ResponseWriter, v any) { JSON(w, http.StatusCreated, v) }
func NoContent(w http.ResponseWriter)      { w.WriteHeader(http.StatusNoContent) }

// Error writes a domain error as {"error": "<code>"}; unknown errors become a 500.
func Error(w http.ResponseWriter, r *http.Request, err error) {
	if e, ok := domain.AsError(err); ok {
		JSON(w, e.Status, e)
		return
	}
	slog.Error("request failed", "method", r.Method, "path", r.URL.Path, "err", err)
	JSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error"})
}

// Decode reads a JSON body (max 1 MB) into v.
func Decode(r *http.Request, v any) error {
	dec := json.NewDecoder(io.LimitReader(r.Body, 1<<20))
	if err := dec.Decode(v); err != nil && !errors.Is(err, io.EOF) {
		return domain.Bad("invalid_json")
	}
	return nil
}

// DecodeMap decodes a JSON object for PATCH endpoints, keeping only present keys.
func DecodeMap(r *http.Request) (map[string]any, error) {
	m := map[string]any{}
	if err := Decode(r, &m); err != nil {
		return nil, err
	}
	return m, nil
}
