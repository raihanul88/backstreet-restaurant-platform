// Command api runs the Backstreet Rest HTTP API.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/backstreet/backend/internal/auth"
	"github.com/backstreet/backend/internal/config"
	"github.com/backstreet/backend/internal/database"
	apihttp "github.com/backstreet/backend/internal/http"
	"github.com/backstreet/backend/internal/realtime"
	"github.com/backstreet/backend/internal/repository"
	"github.com/backstreet/backend/internal/seed"
	"github.com/backstreet/backend/internal/service"
)

func main() {
	cfg := config.Load()
	slog.SetDefault(slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})))
	if cfg.IsProd() && cfg.JWTSecret == "dev-only-change-me" {
		slog.Error("JWT_SECRET must be set in production")
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	db, err := database.Open(cfg.DBDriver, cfg.DBDSN)
	if err != nil {
		slog.Error("open database", "err", err)
		os.Exit(1)
	}
	defer db.Close()
	if err := db.Migrate(ctx); err != nil {
		slog.Error("migrate", "err", err)
		os.Exit(1)
	}
	if err := seed.Run(ctx, db, cfg.SeedDemo); err != nil {
		slog.Error("seed", "err", err)
		os.Exit(1)
	}

	svc := service.New(db, realtime.NewHub(), cfg)
	iss := auth.NewIssuer(cfg.JWTSecret, cfg.StaffTokenTTL)

	go func() { // housekeeping: drop expired customer sessions and old OTPs
		t := time.NewTicker(time.Hour)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				if err := repository.PurgeExpired(ctx, db); err != nil {
					slog.Warn("purge expired", "err", err)
				}
			}
		}
	}()

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           apihttp.NewRouter(cfg, svc, iss),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	go func() {
		slog.Info("api listening", "addr", srv.Addr, "db", cfg.DBDriver, "env", cfg.Env)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("server", "err", err)
			stop()
		}
	}()

	<-ctx.Done()
	slog.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}
