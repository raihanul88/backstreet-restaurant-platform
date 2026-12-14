# Backstreet Rest — Restaurant Platform

Customer ordering website, QR table menu and staff system (POS, kitchen, delivery,
menu, tables, reports, settings) for Backstreet Rest at Rongdhonu Food Court, DIU.

| Part | Stack |
|------|-------|
| `frontend/` | Next.js 16 (App Router, Turbopack), React 19, TypeScript, MUI 9 (CSS variables, light/dark), Hugeicons, SWR, MUI X Charts |
| `backend/`  | Go 1.27, chi router, `database/sql`, SQLite (pure Go, no CGO) → PostgreSQL-ready, JWT staff auth, email + password customer accounts, Server-Sent Events |
| `backstreet-rest-code (1)/` | The original plain HTML/JS + Supabase site, kept for reference only |

```
Backstreet/
├── backend/
│   ├── cmd/api/main.go              # entrypoint: config → DB → migrate → seed → HTTP server
│   └── internal/
│       ├── config/                  # env/.env loading
│       ├── database/                # driver-agnostic DB wrapper, ? → $n rebinding, migration runner
│       │   └── migrations/{sqlite,postgres}/0001_init.sql
│       ├── domain/                  # core types + typed business errors
│       ├── repository/              # all SQL (portable, no DB-specific functions)
│       ├── service/                 # business rules (ported from the Supabase SQL functions/triggers)
│       │   ├── orders.go            # create, totals, status lifecycle, kitchen auto-advance, stock, settle
│       │   ├── promo.go             # coupon validation & discount
│       │   ├── customer.go          # customer sign-up/login, website + QR ordering, waiter/bill requests
│       │   ├── public.go            # public menu, order tracking
│       │   ├── reports.go           # sales reports (computed in Go → works on any DB)
│       │   └── branch.go / ratelimit.go
│       ├── realtime/                # in-process pub/sub for SSE
│       ├── auth/                    # JWT + bcrypt
│       ├── seed/                    # first manager account + optional demo menu
│       └── http/                    # router, middleware (auth/roles/logging), handlers, JSON helpers
└── frontend/
    └── src/
        ├── app/
        │   ├── (customer)/          # website: /, /menu, /cart, /orders, /orders/[id], /offers, /profile, /help
        │   ├── t/[token]/           # QR table menu (was m.html?t=…)
        │   └── staff/               # /staff/login + (app)/pos, kitchen, delivery, menu, tables, reports, settings
        ├── features/customer|staff/ # feature components & providers
        ├── components/              # shared UI (Icon, toasts, chips, steppers…)
        ├── lib/                     # api client, types, formatting, hooks, i18n (EN / বাংলা / 中文)
        ├── theme/                   # MUI theme (brand crimson + gold, light & dark) and providers
        └── proxy.ts                 # redirects logged-out visitors away from /staff
```

## Run it locally

Requirements: **Go 1.27+** and **Node.js LTS** (24 or 26). Pre-release Node builds (e.g. v27 alpha) break Next.js.

```powershell
cd backend; go run ./cmd/api
```

```powershell
cd frontend; npm install; npm run dev
```

- Website: http://localhost:3000
- Staff: http://localhost:3000/staff, first login: use the manager account created by the seed step, then change its password immediately in Settings
- QR menus: Staff → Tables → each card links to `/t/<token>`
- Customers: http://localhost:3000/login → **Sign up** with name, email and password (no phone or SMS needed)

The frontend proxies `/api/*` and `/uploads/*` to the Go API (`API_ORIGIN`, default `http://localhost:8080`),
so cookies are first-party and there is no CORS setup in normal use.

## Roles

| Role | Can use |
|------|---------|
| cashier | POS, delivery, kitchen, accept/reject website orders, settle bills, mark dishes sold out / stock |
| kitchen | Kitchen display (start / ready / served, tick dishes) |
| manager | Everything, plus menu, coupons, tables & QR codes, reports, store settings, staff and riders |

## API overview (`/api/v1`)

| Area | Endpoints |
|------|-----------|
| Public website | `GET /public/menu`, `POST /public/promo/check`, `POST /public/auth/register`, `POST /public/auth/login`, `POST /public/auth/logout`, `POST /public/auth/password`, `GET/PATCH /public/me`, `GET/POST /public/orders`, `GET /public/orders/{publicId}`, `POST /public/orders/{publicId}/pay-test` |
| QR table | `GET /qr/{token}/menu`, `POST /qr/{token}/promo/check`, `POST /qr/{token}/orders`, `POST /qr/{token}/requests` |
| Staff auth | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/password` |
| Orders | `GET/POST /orders`, `GET /orders/{id}`, `PATCH /orders/{id}/status`, `PATCH /orders/{id}/rider`, `POST /orders/{id}/accept`, `POST /orders/{id}/reject`, `POST /orders/settle`, `POST /orders/promo`, `PATCH /order-items/{id}/status`, `POST /promo/check` |
| Catalog | `GET/POST /categories`, `PATCH/DELETE /categories/{id}`, `GET/POST /menu-items`, `PATCH/DELETE /menu-items/{id}`, `POST /menu-items/{id}/image` |
| Admin | `tables`, `riders`, `branch`, `staff`, `promo-codes`, `service-requests`, `GET /reports?from&to` |
| Realtime | `GET /events` (Server-Sent Events: `order.created`, `order.updated`, `request.created`, `request.done`, `menu.updated`) |

Errors are always `{"error": "<code>"}`; the frontend translates codes in `src/lib/i18n/dictionary.ts` (`e_<code>`).

## Moving to PostgreSQL

The app is written so the switch is configuration, not code:

1. All SQL uses `?` placeholders and portable syntax; `internal/database` rewrites placeholders to `$1…` for Postgres.
2. Business rules live in Go (`internal/service`), not in DB triggers, and timestamps are written by the app in UTC.
3. A matching schema exists in `internal/database/migrations/postgres/`.

Steps:

```powershell
$env:DB_DRIVER="postgres"; $env:DB_DSN="postgres://user:pass@host:5432/backstreet?sslmode=disable"; go run ./cmd/api
```

Migrations run automatically on start. To bring existing data across, export each table from SQLite
(`sqlite3 data/backstreet.db .dump` or CSV per table) and import into Postgres in dependency order:
branches → staff → categories → menu_items → dining_tables → riders → promo_codes →
customers → orders → order_items → service_requests → customer_sessions.

Later improvements once on Postgres: switch `opening_hours`/`item_ids` to `JSONB`, use a `SEQUENCE` for order numbers,
and back the realtime hub with `LISTEN/NOTIFY` if you run more than one API instance.

## Where the old features went

| Old file | New place |
|----------|-----------|
| `index.html`, `js/web.js` | `frontend/src/app/(customer)/*`, `features/customer/*` |
| `m.html`, `js/customer.js` | `frontend/src/app/t/[token]/page.tsx` |
| `pos.html`, `js/pos.js`, `js/weborder.js` | `app/staff/(app)/pos`, `features/staff/orders.tsx` |
| `kitchen.html`, `delivery.html` | `app/staff/(app)/kitchen`, `app/staff/(app)/delivery` |
| `menu.html`, `tables.html`, `reports.html`, `staff.html` | `app/staff/(app)/menu`, `tables`, `reports`, `settings` |
| `js/print.js` | `printReceipt()` in `features/staff/orders.tsx` |
| `js/i18n*.js`, `js/web-i18n.js` | `frontend/src/lib/i18n/dictionary.ts` |
| `css/theme.css` colours | `frontend/src/theme/theme.ts` |
| Supabase SQL functions & triggers | `backend/internal/service/*` |
| Supabase auth / `web-otp` edge function (now email + password) | `backend/internal/auth`, `service/customer.go` |
| Supabase realtime channels | `backend/internal/realtime` + `GET /api/v1/events` |
| Supabase storage (menu photos) | `POST /menu-items/{id}/image` → `UPLOAD_DIR` |
