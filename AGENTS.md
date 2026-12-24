# AGENTS.md — HSGA Telangana Platform

Rules for every developer and coding agent working in this repository.
Mobile-specific Expo guidance lives in `apps/mobile/AGENTS.md`; read both.

## 1. Project

- Digital management platform for the Hindustan Scouts & Guides Association (HSGA), Telangana State Branch.
- Hierarchy: State → District (33) → School → Unit → Unit Leader / Member.
- About 1,000–1,500 members. Must run reliably for 2+ years.
- Handles **children's personal data** and **finance data**: security comes before speed.

## 2. Tech stack (locked — do not change without team agreement)

| Layer | Choice |
|---|---|
| Mobile | `apps/mobile`: Expo + React Native + TypeScript, expo-router. **Android only**, APK distributed directly (no Play Store, no iOS). |
| Admin web | `apps/web`: React + Vite + TypeScript, React Router. Dev server on port 5180. |
| Shared | `packages/` (planned): database types generated from Supabase, shared validation. |
| Backend | `supabase/` (planned): Supabase Postgres + RLS + Auth + database functions (RPC) + Edge Functions + private Storage. No separate API server. |
| Auth | Email + password, for staff only. Students do not sign in (HSGA, 23 Dec 2026); the Member ID sign-in is switched off. TOTP for privileged users. **No phone OTP.** |
| Messaging | In-app notifications, push (FCM), email. **No SMS or WhatsApp** (paid). |
| i18n | English, Telugu, Hindi, Urdu (Urdu is right-to-left). |

Dependency versions are pinned (Expo 57, React Native 0.86, React 19.2, TypeScript 6). Do not upgrade mid-project. Add mobile packages with `npx expo install`.

The code is identical on Supabase free and paid plans; the plan choice only affects operations (pausing, backups, limits).

## 3. Security rules

1. **The server decides.** Permissions, attendance eligibility, balances, stock and certificate eligibility are enforced in RLS, grants and database functions. UI checks are only convenience.
2. Every table has RLS enabled and explicit grants.
3. Never put service-role keys in the app or in git. Only the anon/publishable key may ship in the app.
4. Never log personal data. Never put real personal data in seeds, fixtures or tests.
5. Do not collect Aadhaar numbers. Collect location only when the user starts a check-in; no background location.
6. Most members are minors: plan for guardian consent and purpose-limited collection (India DPDP Act 2023).

## 4. Data rules

1. Money is stored as **integer paise**. Never floating point.
2. Ledger and audit tables are never UPDATEd or DELETEd. Payments, adjustments, reversals and corrections are **new rows**.
3. All schema changes are **new migration files** in `supabase/migrations`. Never edit an applied migration.
4. Audit events are written in the same transaction as the change they record.

## 5. Mobile rules

1. Screens never import mock data directly. They call services through interfaces (e.g. `checkInService`).
2. Show or hide features from **permissions**, not hardcoded role names.
3. No feature may require paid SMS or WhatsApp.
4. The app shows success for server-checked actions (attendance, approvals) only after the server confirms.
5. No default or pre-filled credentials anywhere in the app.

## 6. Git workflow

- `main` stays stable. **Every feature or task gets its own branch** off `main`:
  - `feat/<name>` new feature, `fix/<name>` bug fix, `chore/<name>` cleanup/tooling, `docs/<name>` docs only.
- One feature per branch. When a bug appears later in a feature, fix it on a `fix/` branch.
- Commit messages follow Conventional Commits (`feat(mobile): ...`, `fix(db): ...`).
- Merge to `main` only after the checks in section 7 pass and the diff has been reviewed.

## 7. Working rules

1. Before editing, show a short plan. Make small, focused changes.
2. Before saying a task is done, run from the repo root:
   - `npm run mobile:typecheck`
   - `npm run mobile:lint`
   - (when `apps/web` changed) `npm run web:typecheck` and `npm run web:lint`
   - (when `supabase/` exists) `supabase test db`
3. List every file you changed and anything you could not verify.
4. **Never invent requirements.** If something is unclear, write it down as a question.
5. Anything touching auth, RLS, finance, audit, migrations or attendance logic must be **hand-reviewed** by a developer before merge.
6. Do not build inventory (stock), vendor or per-student fee features: HSGA does not need them (24 Dec 2026). Fee amounts are typed in by HSGA, never written in code.
