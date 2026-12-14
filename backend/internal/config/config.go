// Package config loads runtime settings from environment variables (and an optional .env file).
package config

import (
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

type Config struct {
	Env  string // development | production
	Port string

	// DBDriver is "sqlite" today and "postgres" after the migration.
	DBDriver string
	// DBDSN is a file path for sqlite or a connection URL for postgres.
	DBDSN string

	JWTSecret     string
	StaffTokenTTL time.Duration
	WebSessionTTL time.Duration

	CORSOrigins  []string
	CookieDomain string
	CookieSecure bool

	UploadDir string
	PublicURL string // base URL used to build absolute upload links

	TimeZone string

	SeedDemo bool
}

func Load() Config {
	_ = godotenv.Load()
	env := get("APP_ENV", "development")
	return Config{
		Env:           env,
		Port:          get("PORT", "8080"),
		DBDriver:      get("DB_DRIVER", "sqlite"),
		DBDSN:         get("DB_DSN", "data/backstreet.db"),
		JWTSecret:     get("JWT_SECRET", "dev-only-change-me"),
		StaffTokenTTL: duration("STAFF_TOKEN_TTL", 12*time.Hour),
		WebSessionTTL: duration("WEB_SESSION_TTL", 90*24*time.Hour),
		CORSOrigins:   split(get("CORS_ORIGINS", "http://localhost:3000")),
		CookieDomain:  get("COOKIE_DOMAIN", ""),
		CookieSecure:  boolean("COOKIE_SECURE", env == "production"),
		UploadDir:     get("UPLOAD_DIR", "data/uploads"),
		PublicURL:     strings.TrimRight(get("PUBLIC_URL", ""), "/"),
		TimeZone:      get("APP_TIMEZONE", "Asia/Dhaka"),
		SeedDemo:      boolean("SEED_DEMO", env != "production"),
	}
}

func (c Config) IsProd() bool { return c.Env == "production" }

func get(k, d string) string {
	if v, ok := os.LookupEnv(k); ok && v != "" {
		return v
	}
	return d
}

func boolean(k string, d bool) bool {
	if v, err := strconv.ParseBool(get(k, "")); err == nil {
		return v
	}
	return d
}

func duration(k string, d time.Duration) time.Duration {
	if v, err := time.ParseDuration(get(k, "")); err == nil {
		return v
	}
	return d
}

func split(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}
