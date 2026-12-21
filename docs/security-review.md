# Security review before going live

Date: 21 December 2026. Scope: the database (tables, access rules,
functions), file storage, edge functions, sign-in settings, the web portal
and the Android app, as on `main` plus branch `security/review`.

Not covered here: the unmerged branches `feat/weekly-backup` and
`perf/scale-test` (the second changes access rules and must pass
`security_guards.sql` before merging), and a penetration test by an outside
party.

## Result

No way was found for a user to see or change data outside their role and
area, or for a signed-out visitor to reach member data. Two weaknesses were
fixed and one future risk is now guarded by a test.

## Fixed

1. **Phone backups could copy children's data to Google Drive.** Android's
   app backup was on (Expo's default), so the sign-in session and the offline
   camp rosters could be included in the phone owner's cloud backup. Turned
   off (`android.allowBackup: false`). Takes effect in the next APK build;
   after reinstalling, leaders simply sign in again.
2. **No content security policy on the portal.** Added a strict one: scripts
   and styles only from the portal itself, data only to our Supabase project,
   no framing. If a script injection were ever found, it could not load code
   from elsewhere or send data away. Every page was tested with it.
3. **Guard tests** (`supabase/tests/database/security_guards.sql`, 12
   checks). Supabase gives every new table and function to signed-out
   visitors unless each migration takes it back; these tests now fail if one
   forgets, if a view appears in public, if a raised-rights function has no
   fixed search path, or if a role other than the Super Admin gets user
   management (see "Watch" below).

## Checked and sound

- **Tables:** row-level security on every public table; signed-out visitors
  reach none; private tables (sign-in failures, alerts, push queue) reach no
  app user; signed-in users write only through checked functions, and may
  directly change only their own display name.
- **Functions:** 85 functions run with raised rights; each checks the
  caller's permission and area (directly or through the shared helpers) and
  fixes its search path. Signed-out visitors can call only the certificate
  check (needs the unguessable 128-bit code printed on the certificate; shows
  only what the certificate shows) and failed sign-in recording (capped per
  network and overall).
- **Number sequences** (member, certificate, badge numbers) are server-only.
- **Files:** one private bucket, no direct access rules; upload and download
  only through short-lived signed links after a permission check, and every
  download is recorded.
- **Edge functions:** all require a signed-in token; permission checks and
  audit run as the caller; the server key is used only for the steps that
  need it (create a login, set a password, remove two-step, sign a file
  link); nothing personal is logged; browser access limited to the portal's
  address.
- **Sign-in:** signup off, 10-character minimum, one-hour tokens, exact
  return addresses, two-step for privileged roles, failed sign-in alerts.
- **Portal and app code:** no HTML injection points, no logging, no secrets
  in git, links only to fixed addresses, CSV exports neutralise spreadsheet
  formulas, camp rolls stored offline are sent only with the sign-in of the
  leader who took them.

## Watch (accepted for now)

- **Role assignment** checks "user management anywhere in the
  organisation". Safe while only the Super Admin has it (now tested). If HSGA
  wants district officials to create users, `assign_role` must first check
  the target area and that the role given is not above the giver's.
- **A stolen signed-in session can change the password** without the old
  one. Supabase's "secure password change" would ask for an emailed code,
  which members (no email) cannot receive. Sessions are short (one hour,
  refreshed), end on idle, and are cut on sign-out everywhere.
- **The phone stores its sign-in session unencrypted** in the app's private
  storage (protected by Android's app sandbox and device encryption). Moving
  it to the encrypted keystore is a possible later improvement.
- **A member account that later also gets a staff role** could have its
  password reset by a leader over that member. Give staff their own email
  login instead of adding roles to a member login.
