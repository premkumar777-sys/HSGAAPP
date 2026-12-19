# HSGA Admin Web Portal

React + TypeScript + Vite admin portal for HSGA Telangana. See the root
`README.md` and `AGENTS.md` for project rules.

## Status

Skeleton only. Pages read from **mock services** in `src/services/` with
synthetic sample data. No Supabase connection yet.

## Run

Requires Node.js 20.19+ or 22.12+ (Vite 8).

```sh
npm install          # inside apps/web
npm run dev          # http://localhost:5180
```

From the repo root: `npm run web:dev`, `web:build`, `web:typecheck`, `web:lint`.

## Structure

| Folder | Purpose |
|---|---|
| `src/services/` | Service interfaces + mock implementations. Pages never import data directly. |
| `src/auth/` | Session context, `can(permission)` helper, route guards |
| `src/layouts/` | App shell: sidebar menu (shown by permission) and top bar |
| `src/pages/` | Login, dashboard, districts, schools, units, placeholders |
| `src/hooks/` | `useServiceData`: loads data and ignores stale responses |
| `src/styles/` | Global CSS with the HSGA colours (same as the mobile theme) |

## Rules

- Menu items and pages are shown from **permissions**, not role names. This is
  convenience only: the database (RLS) enforces access.
- Only the publishable key may go in `.env.local`. Never a service-role key:
  every `VITE_` variable ships to the browser.
- No real personal data in sample data or screenshots.
