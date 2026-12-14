package domain

import (
	"errors"
	"net/http"
)

// Error is a business error with a stable machine code (used by the frontend for translations).
type Error struct {
	Code   string `json:"error"`
	Status int    `json:"-"`
	Extra  any    `json:"details,omitempty"`
}

func (e *Error) Error() string { return e.Code }

func E(status int, code string) *Error { return &Error{Code: code, Status: status} }

var (
	ErrNotFound     = E(http.StatusNotFound, "not_found")
	ErrUnauthorized = E(http.StatusUnauthorized, "unauthorized")
	ErrForbidden    = E(http.StatusForbidden, "not_allowed")
	ErrBadRequest   = E(http.StatusBadRequest, "bad_request")
)

// Bad returns a 400 with the given code (e.g. "empty_order", "promo_invalid").
func Bad(code string) *Error { return E(http.StatusBadRequest, code) }

// Conflict returns a 409 with the given code (e.g. "not_pending", "out_of_stock").
func Conflict(code string) *Error { return E(http.StatusConflict, code) }

func AsError(err error) (*Error, bool) {
	var e *Error
	ok := errors.As(err, &e)
	return e, ok
}
