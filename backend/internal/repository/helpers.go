// Package repository contains all SQL. Every function takes a database.Querier so it can run
// on the pool or inside a transaction started by the service layer.
package repository

import (
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"github.com/backstreet/backend/internal/domain"
	"github.com/google/uuid"
)

func NewID() string { return uuid.NewString() }

// Now returns the current UTC time truncated to microseconds (portable across sqlite/postgres).
func Now() time.Time { return time.Now().UTC().Truncate(time.Microsecond) }

func notFound(err error) error {
	if errors.Is(err, sql.ErrNoRows) {
		return domain.ErrNotFound
	}
	return err
}

func toJSON(v any) string {
	b, _ := json.Marshal(v)
	return string(b)
}

func strs(s string) []string {
	var out []string
	_ = json.Unmarshal([]byte(s), &out)
	if out == nil {
		out = []string{}
	}
	return out
}

// Patch is a whitelisted partial update: column -> value.
type Patch map[string]any

// set builds "a = ?, b = ?" for the whitelisted columns present in p.
func (p Patch) set(allowed ...string) (string, []any) {
	var sqlStr string
	var args []any
	for _, col := range allowed {
		v, ok := p[col]
		if !ok {
			continue
		}
		if sqlStr != "" {
			sqlStr += ", "
		}
		sqlStr += col + " = ?"
		args = append(args, v)
	}
	return sqlStr, args
}
