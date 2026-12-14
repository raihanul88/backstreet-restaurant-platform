// Package database wraps database/sql so the rest of the app is driver-agnostic.
//
// All SQL in this project is written with "?" placeholders and portable syntax
// (no now(), no RETURNING-only features, no JSON operators). When the driver is
// postgres, placeholders are rewritten to $1, $2, ... automatically. Switching
// from SQLite to PostgreSQL is therefore a config change (DB_DRIVER/DB_DSN) plus
// running the postgres migrations.
package database

import (
	"context"
	"database/sql"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	_ "github.com/jackc/pgx/v5/stdlib" // postgres driver ("pgx")
	_ "modernc.org/sqlite"             // pure-Go sqlite driver ("sqlite"), no CGO needed
)

const (
	SQLite   = "sqlite"
	Postgres = "postgres"
)

// Querier is satisfied by both *DB and *Tx so repositories work inside or outside a transaction.
type Querier interface {
	ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error)
	QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error)
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
}

type DB struct {
	raw    *sql.DB
	Driver string
}

func Open(driver, dsn string) (*DB, error) {
	var (
		raw *sql.DB
		err error
	)
	switch driver {
	case SQLite:
		if dir := filepath.Dir(dsn); dir != "." {
			if err := os.MkdirAll(dir, 0o755); err != nil {
				return nil, err
			}
		}
		// WAL + busy timeout give good concurrency for a single-node deployment.
		raw, err = sql.Open("sqlite", "file:"+dsn+"?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)&_time_format=sqlite")
		if err == nil {
			raw.SetMaxOpenConns(1) // sqlite allows one writer; serialising avoids SQLITE_BUSY
		}
	case Postgres:
		raw, err = sql.Open("pgx", dsn)
		if err == nil {
			raw.SetMaxOpenConns(20)
			raw.SetMaxIdleConns(5)
		}
	default:
		return nil, fmt.Errorf("unsupported DB_DRIVER %q (use sqlite or postgres)", driver)
	}
	if err != nil {
		return nil, err
	}
	if err := raw.Ping(); err != nil {
		return nil, err
	}
	return &DB{raw: raw, Driver: driver}, nil
}

func (d *DB) Close() error { return d.raw.Close() }

func (d *DB) ExecContext(ctx context.Context, q string, args ...any) (sql.Result, error) {
	return d.raw.ExecContext(ctx, rebind(d.Driver, q), args...)
}
func (d *DB) QueryContext(ctx context.Context, q string, args ...any) (*sql.Rows, error) {
	return d.raw.QueryContext(ctx, rebind(d.Driver, q), args...)
}
func (d *DB) QueryRowContext(ctx context.Context, q string, args ...any) *sql.Row {
	return d.raw.QueryRowContext(ctx, rebind(d.Driver, q), args...)
}

// Tx is a driver-aware transaction.
type Tx struct {
	raw    *sql.Tx
	driver string
}

func (t *Tx) ExecContext(ctx context.Context, q string, args ...any) (sql.Result, error) {
	return t.raw.ExecContext(ctx, rebind(t.driver, q), args...)
}
func (t *Tx) QueryContext(ctx context.Context, q string, args ...any) (*sql.Rows, error) {
	return t.raw.QueryContext(ctx, rebind(t.driver, q), args...)
}
func (t *Tx) QueryRowContext(ctx context.Context, q string, args ...any) *sql.Row {
	return t.raw.QueryRowContext(ctx, rebind(t.driver, q), args...)
}

// WithTx runs fn in a transaction, committing on success and rolling back on error/panic.
func (d *DB) WithTx(ctx context.Context, fn func(tx *Tx) error) (err error) {
	raw, err := d.raw.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	tx := &Tx{raw: raw, driver: d.Driver}
	defer func() {
		if p := recover(); p != nil {
			_ = raw.Rollback()
			panic(p)
		}
		if err != nil {
			_ = raw.Rollback()
		}
	}()
	if err = fn(tx); err != nil {
		return err
	}
	return raw.Commit()
}

// rebind converts "?" placeholders to "$n" for postgres. Question marks inside
// single-quoted string literals are left untouched.
func rebind(driver, q string) string {
	if driver != Postgres || !strings.Contains(q, "?") {
		return q
	}
	var b strings.Builder
	b.Grow(len(q) + 16)
	n, inStr := 0, false
	for i := 0; i < len(q); i++ {
		c := q[i]
		if c == '\'' {
			inStr = !inStr
		}
		if c == '?' && !inStr {
			n++
			b.WriteByte('$')
			b.WriteString(strconv.Itoa(n))
			continue
		}
		b.WriteByte(c)
	}
	return b.String()
}

// In expands a slice into "?, ?, ?" and returns the args, for "x IN (...)" clauses.
func In[T any](vals []T) (string, []any) {
	if len(vals) == 0 {
		return "NULL", nil
	}
	args := make([]any, len(vals))
	for i, v := range vals {
		args[i] = v
	}
	return strings.TrimSuffix(strings.Repeat("?, ", len(vals)), ", "), args
}
