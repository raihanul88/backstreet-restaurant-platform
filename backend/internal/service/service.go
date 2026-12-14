// Package service holds the business rules. They used to live in Postgres functions and
// triggers on Supabase; keeping them in Go makes them database-independent and testable.
package service

import (
	"time"

	"github.com/backstreet/backend/internal/config"
	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/realtime"
)

type Service struct {
	DB  *database.DB
	Hub *realtime.Hub
	Cfg config.Config
	Loc *time.Location
}

func New(db *database.DB, hub *realtime.Hub, cfg config.Config) *Service {
	loc, err := time.LoadLocation(cfg.TimeZone)
	if err != nil {
		loc = time.FixedZone("Asia/Dhaka", 6*3600) // Windows without tzdata: fall back to UTC+6
	}
	return &Service{DB: db, Hub: hub, Cfg: cfg, Loc: loc}
}

// Event types pushed to staff screens.
const (
	EvOrderCreated   = "order.created"
	EvOrderUpdated   = "order.updated"
	EvRequestCreated = "request.created"
	EvRequestDone    = "request.done"
	EvMenuUpdated    = "menu.updated"
)
