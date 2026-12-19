# HSGA Admin Web Portal

React + TypeScript + Vite admin portal for HSGA Telangana. See the root
`README.md` and `AGENTS.md` for project rules.

## Status

Connected to Supabase. Real sign-in (email + password), menus from the
user's database permissions, districts/schools/units filtered by RLS, and a
Users & roles page for Super Admins (accounts are created by the
`admin-create-user` Edge Function). Members, attendance and the rest are
placeholders.

## Run

Requires Node.js 20.19+ or 22.12+ (Vite 8).

Needs the local Supabase stack (see `docs/supabase-development.md`):

```sh
supabase start                       # repo root
supabase functions serve             # separate terminal, for creating users
supabase/scripts/create-dev-admin.sh you@example.test "Your Name"
cp apps/web/.env.example apps/web/.env.local   # then paste the publishable key
                                               # from `supabase status`
npm install && npm run dev           # inside apps/web: http://localhost:5180
```

After changing the schema, regenerate the types:
`supabase gen types typescript > apps/web/src/lib/database.types.ts`.

From the repo root: `npm run web:dev`, `web:build`, `web:typecheck`, `web:lint`.

## Structure

| Folder | Purpose |
|---|---|
| `src/services/` | Service interfaces + Supabase implementations. Pages never call Supabase directly. |
| `src/lib/` | Supabase client (publishable key only) and generated database types |
| `src/auth/` | Session context, `can(permission)` helper, route guards |
| `src/layouts/` | App shell: sidebar menu (shown by permission) and top bar |
| `src/pages/` | Login, change password, dashboard, districts, schools, units, users, placeholders |
| `src/hooks/` | `useServiceData`: loads data and ignores stale responses |
| `src/styles/` | Global CSS with the HSGA colours (same as the mobile theme) |

## Rules

- Menu items and pages are shown from **permissions**, not role names. This is
  convenience only: the database (RLS) enforces access.
- Only the publishable key may go in `.env.local`. Never a service-role key:
  every `VITE_` variable ships to the browser.
- No real personal data in sample data or screenshots.
