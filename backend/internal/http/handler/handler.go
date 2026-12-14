// Package handler maps HTTP requests onto the service layer.
package handler

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/backstreet/backend/internal/auth"
	"github.com/backstreet/backend/internal/config"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/http/middleware"
	"github.com/backstreet/backend/internal/repository"
	"github.com/backstreet/backend/internal/service"
)

type Handler struct {
	Svc *service.Service
	Iss *auth.Issuer
	Cfg config.Config
}

func New(svc *service.Service, iss *auth.Issuer, cfg config.Config) *Handler {
	return &Handler{Svc: svc, Iss: iss, Cfg: cfg}
}

func branchOf(r *http.Request) string { return middleware.Staff(r).BranchID }

// field kinds used to validate PATCH bodies
type kind int

const (
	kStr kind = iota
	kNullStr
	kInt
	kNullInt
	kNum
	kNullNum
	kBool
	kNullTime
	kStrs
	kAny
)

// cleanPatch converts a decoded JSON object into a typed repository.Patch,
// keeping only whitelisted fields and rejecting values of the wrong type.
func cleanPatch(in map[string]any, schema map[string]kind) (repository.Patch, error) {
	p := repository.Patch{}
	for k, v := range in {
		kd, ok := schema[k]
		if !ok {
			continue
		}
		bad := domain.Bad("invalid_" + k)
		switch kd {
		case kStr, kNullStr:
			if v == nil {
				if kd == kStr {
					return nil, bad
				}
				p[k] = nil
				continue
			}
			s, ok := v.(string)
			if !ok {
				return nil, bad
			}
			s = strings.TrimSpace(s)
			if s == "" && kd == kNullStr {
				p[k] = nil
			} else if s == "" {
				return nil, bad
			} else {
				p[k] = s
			}
		case kInt, kNullInt, kNum, kNullNum:
			if v == nil {
				if kd == kInt || kd == kNum {
					return nil, bad
				}
				p[k] = nil
				continue
			}
			f, ok := v.(float64)
			if !ok || f < 0 {
				return nil, bad
			}
			if kd == kInt || kd == kNullInt {
				p[k] = int(f)
			} else {
				p[k] = f
			}
		case kBool:
			b, ok := v.(bool)
			if !ok {
				return nil, bad
			}
			p[k] = b
		case kNullTime:
			if v == nil || v == "" {
				p[k] = nil
				continue
			}
			s, ok := v.(string)
			t, err := time.Parse(time.RFC3339, s)
			if !ok || err != nil {
				return nil, bad
			}
			p[k] = t.UTC()
		case kStrs:
			arr, ok := v.([]any)
			if !ok && v != nil {
				return nil, bad
			}
			out := []string{}
			for _, x := range arr {
				out = append(out, fmt.Sprint(x))
			}
			p[k] = out
		case kAny:
			p[k] = v
		}
	}
	return p, nil
}

func str(p repository.Patch, k string) string {
	s, _ := p[k].(string)
	return s
}

func strPtr(p repository.Patch, k string) *string {
	if s, ok := p[k].(string); ok {
		return &s
	}
	return nil
}

func numPtr(p repository.Patch, k string) *float64 {
	if f, ok := p[k].(float64); ok {
		return &f
	}
	return nil
}

func intPtr(p repository.Patch, k string) *int {
	if i, ok := p[k].(int); ok {
		return &i
	}
	return nil
}

func timePtr(p repository.Patch, k string) *time.Time {
	if t, ok := p[k].(time.Time); ok {
		return &t
	}
	return nil
}
