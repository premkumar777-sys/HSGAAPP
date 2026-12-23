# Supabase foundation

This repository starts with the Supabase database foundation only. It has no
web or mobile application package yet. The CLI configuration, migration and
database test are the source of truth; do not make untracked schema changes in
the Supabase dashboard.

## Schema and security model

See [data-model.md](./data-model.md) for entity relationships, constraints,
permission behavior and the important security decisions.

The initial migration creates the organisation hierarchy, Auth-linked
profiles, role and permission catalogs, scoped user assignments and protected
audit events. It does not create members, attendance or other business
modules, nor does it provision a real user or organisation.

All application tables in `public` have RLS enabled. Authenticated clients
receive only scoped `SELECT` access to the hierarchy and catalogs, their own
profile and their own assignments. They may update only their profile's
`display_name`. The schema provides no client-side grant for changing the
hierarchy, roles, permissions or assignments. Audit events have no client
grants or policies; the trusted server role can append and read them but has
no update/delete grant.

The permission-check helper lives in the non-API `private` schema and derives
authority from `auth.uid()` and persisted role assignments. The seeded roles
are reference definitions, not administrator accounts: no assignments or
credentials are seeded. Service-role access bypasses RLS and must remain on
trusted server infrastructure; it must never be placed in a browser or APK.
Until reviewed server-side workflows exist, privileged provisioning and
mutations require a trusted operator using a controlled server/database
connection or reviewed migration.

Local Auth signup is enabled for development, but new accounts receive no
assignments and therefore cannot read the organisation hierarchy. Decide on
an invite-only or approved provisioning flow before configuring a hosted
environment.

## macOS prerequisites

- Install Docker Desktop (or another Docker-compatible runtime supported by
  Supabase) and start it.
- Install the Supabase CLI, for example with Homebrew:

  ```sh
  brew install supabase/tap/supabase
  ```

- Verify both tools:

  ```sh
  docker info
  supabase --version
  ```

  `docker info` should show a running daemon, not just the Docker client
  version. Local Supabase runs several containers and requires Docker
  resources; if startup fails, check Docker Desktop is running and has enough
  memory/disk before retrying.

Node.js, a JavaScript package manager and app-specific dependencies are not
needed for this database-only foundation. No database password or access
token is required to run the local stack.

## Start and verify local development

This repository is already initialized: `supabase/config.toml` is checked in.
For a new repository that does not yet have a `supabase/` directory, run
`supabase init` from its root; do not use `--force` in this repository because
it overwrites the tracked configuration.

Run these commands from this repository's root:

```sh
supabase start
supabase status
supabase test db
```

`supabase start` starts the local services and applies migrations to a fresh
local database. `supabase status` reports local service URLs and development
keys; keep these local and do not commit or share privileged keys.
`supabase test db` runs the SQL permission tests in
`supabase/tests/database/`.

The local API is configured at `http://127.0.0.1:54321`, PostgreSQL at
`127.0.0.1:54322`, and Studio at `http://127.0.0.1:54323`. Use only
synthetic data locally. `supabase stop` stops the local services.

To rebuild a disposable local database from migrations, the CLI supports
`supabase db reset`. This deletes local database data; inspect the target and
command carefully. Never run a reset against a remote project.

## Local data, a local login and Edge Functions

`supabase db reset` also loads `supabase/seed.sql`: a synthetic organisation
with six districts, five demo schools and five units. It creates no people.

To sign in to the web portal locally, create a Super Admin:

```sh
supabase/scripts/create-dev-admin.sh you@example.test "Your Name"
```

The script refuses any non-local API URL. It generates a random password and
saves it to `supabase/.dev-admin.local` (git-ignored). Run it again after
every `supabase db reset`, because a reset deletes all local users.

For the full set of test logins and fictional data (a Super Admin, a Scout
Master, a School Coordinator, a District Official and a State Official;
four members; training progress; a member ready for a certificate; and an
approved camp running from today), run instead:

```sh
supabase db reset
supabase/scripts/seed-dev-test-data.sh
```

Passwords are random and saved to `supabase/.dev-admin.local` and
`supabase/.dev-test-users.local` (both git-ignored). To give every test login
the same password (10+ characters, local only), run
`DEV_TEST_PASSWORD=<password> supabase/scripts/seed-dev-test-data.sh`. The
script refuses a non-local project and stops if test users already exist.

## Automatic checks on GitHub

`.github/workflows/checks.yml` runs on every push and pull request:

- **Database tests:** starts a throwaway local Supabase in the runner, runs
  `supabase test db`, checks the committed TypeScript types match the
  migrations, and runs the test-data script.
- **Web portal:** `npm ci`, typecheck, lint and build.
- **Mobile app:** `npm ci`, typecheck and lint.

No secrets or hosted project are involved. Results show on the repository's
Actions tab and as a tick or cross next to each commit. Fix a red cross
before merging to `main`.

Edge Functions live in `supabase/functions`. Serve them locally with
`supabase functions serve` (keep it running in its own terminal).
`admin-create-user` creates staff accounts: it checks the caller holds
`users.manage`, creates the Auth user with a temporary password, assigns the
role with the caller's own token (so the database writes the audit event as
that administrator) and deletes the new account again if any step fails.
Public sign-up is disabled in `config.toml`; only administrators create
accounts. For a remote project, set the `ALLOWED_ORIGINS` function secret to
the portal's real address.

### Mobile app against local Supabase

Copy `apps/mobile/.env.example` to `apps/mobile/.env.local` and paste the
publishable key from `supabase status`. An Android emulator reaches your Mac
at `10.0.2.2`; a physical phone needs your Mac's LAN address. Expo reads
`.env.local` when it builds, and that file wins over shell variables, so
change the file (and restart with `--clear`) when switching targets.

#### A test APK against local Supabase

The `local-test` build profile in `apps/mobile/eas.json` builds an APK that
talks to the Supabase on a developer's Mac over Wi-Fi:

```sh
cd apps/mobile
npx eas-cli@latest build --platform android --profile local-test
```

It installs as a separate app, **HSGA Local Test** (`org.hsga.telangana.localtest`),
so it never replaces the real one. Its server address is fixed in `eas.json`
when it is built (`EXPO_PUBLIC_SUPABASE_URL`): if the Mac's Wi-Fi address
changes, update it and build again. Only this variant allows plain `http`
(`app.config.ts`); every other build blocks it and must use an `https` server.
The development-only "test location" button is not in an APK, so a check-in
uses the phone's real location.

Student sign-in is switched off (docs/data-model.md). When it is on, members
without an email sign in with their Member ID, which the app maps to
`<member id in lower case>@members.hsga-tg.invalid` (see
`apps/mobile/src/lib/memberLogin.ts`). The Members module must create member
accounts with exactly that address.

## Review and remote project workflow

Before applying a schema change, review the migration diff and test it against
a clean local database. For a future remote project:

1. Create/select the correct non-production project in Supabase.
2. Authenticate the CLI with `supabase login` (credentials stay outside Git).
3. Link this directory with `supabase link --project-ref <project-ref>`.
4. Review `supabase migration list` and `supabase db diff` as appropriate.
5. Apply only after explicit review/approval, using
   `supabase db push --dry-run` where supported, then
   `supabase db push` when deployment is approved.

This task does not link, inspect or modify a remote project and does not push
migrations. Never put database passwords, access tokens or service-role keys
in source files, client environment variables or command history. Use a
trusted secret manager or an interactive prompt if a future CLI operation
requires credentials.

## RLS verification checklist

The SQL test creates only fictional local users and data, then checks:

- an assigned district role can read its own district and descendants, but
  not another district or organisation;
- a school-scoped user can read the assigned school and its ancestors, but
  not a sibling school, another district or the other school's units;
- a user cannot read another user's profile or assignments;
- a banned or soft-deleted Auth user with an otherwise valid JWT cannot read
  hierarchy, catalog, profile or assignment rows, and a profile update affects
  no rows;
- authenticated clients cannot write organisation rows or assignments and
  cannot read audit events.

Before adding a new application table, add RLS, least-privilege grants and
positive **and negative** tests. Test with separate Auth users and scopes;
never use the service role to validate ordinary-user RLS because it bypasses
RLS. Review both policies and SQL grants, and verify unauthenticated (`anon`)
access is denied.

## TypeScript database types

When client packages are added, generate types from the local database after
`supabase start` and successful migrations:

```sh
supabase gen types typescript --local > src/lib/database.types.ts
```

Commit generated types with the application code and regenerate them after
schema changes. If the app chooses a different shared types location, update
the output path to match its conventions. Do not generate client types from a
remote production database during routine development.

## Files in this foundation

- `supabase/config.toml` — local Supabase services, ports and PostgreSQL
  version.
- `supabase/migrations/20261014000000_initial_foundation.sql` — the complete,
  version-controlled initial schema, catalog data, RLS, grants and Auth
  profile trigger.
- `supabase/tests/database/rls.sql` — local pgTAP checks for scope isolation,
  profile/assignment privacy and denied writes.
- `docs/data-model.md` — schema proposal and relationship/security rationale.
- `docs/supabase-development.md` — this macOS setup, migration, remote-link,
  verification and type-generation guide.
- `.gitignore` — ignores local environment files and Supabase CLI temporary
  state; it does not ignore migrations or configuration.
