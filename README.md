# HSGA Digital Management & Operations Platform

> **Project status:** Planning / phased implementation  
> **Primary organisation:** Hindustan Scouts & Guides Association (HSGA), Telangana State Branch  
> **Project type:** Role-based organisational management platform with Android mobile app and admin web portal

A digital platform to manage HSGA's organisational hierarchy, schools, units, members, attendance, training progression, certifications, finance, inventory, vendors, camps, events, projects and reporting.

This README combines the supplied HSGA Product Requirements Document (PRD) with the technical direction agreed for implementation. It is the engineering guide for the repository; it does not replace the signed client scope, data-processing terms or final acceptance criteria.

## Contents

- [1. Product goals](#1-product-goals)
- [2. Scope and delivery strategy](#2-scope-and-delivery-strategy)
- [3. Architecture](#3-architecture)
- [4. Technology stack](#4-technology-stack)
- [5. Repository structure](#5-repository-structure)
- [6. Local development setup](#6-local-development-setup)
- [7. Environment variables](#7-environment-variables)
- [8. Domain modules](#8-domain-modules)
- [9. Organisation model and authorization](#9-organisation-model-and-authorization)
- [10. Attendance and geofencing](#10-attendance-and-geofencing)
- [11. Important data invariants](#11-important-data-invariants)
- [12. Security and privacy requirements](#12-security-and-privacy-requirements)
- [13. Edge cases and failure handling](#13-edge-cases-and-failure-handling)
- [14. Testing strategy](#14-testing-strategy)
- [15. Development workflow and conventions](#15-development-workflow-and-conventions)
- [16. Deployment and APK distribution](#16-deployment-and-apk-distribution)
- [17. Delivery roadmap](#17-delivery-roadmap)
- [18. Definition of done](#18-definition-of-done)
- [19. Decisions to confirm with HSGA](#19-decisions-to-confirm-with-hsga)
- [20. Official documentation](#20-official-documentation)

---

## 1. Product goals

The platform should become a reliable digital source of record for HSGA operations. The organisational hierarchy is:

**State organisation → District → School → Unit → Unit Leader / Member**

The PRD describes a state branch with approximately 33 districts, state officials, school coordinators, Scout Masters, Guide Captains, Scouts/Guides and restricted finance roles.

### Primary goals

- Centralise school, unit leader and member information.
- Enforce role-based and organisation-scoped access.
- Record attendance with timestamp, GPS evidence and configurable geofence validation.
- Track syllabus requirements, training activities, assessments, proficiency badges and certification approvals.
- Manage fees, invoices, payments, receipts, expenses and outstanding balances.
- Generate verifiable certificates with unique identifiers and QR verification.
- Track inventory movements, suppliers and purchase history.
- Support camps, events, projects, document management and reports.
- Preserve traceable audit history for sensitive operations.

### Product principles

1. **Server decides.** The frontend must never be the source of truth for permissions, attendance eligibility, balances, stock or certificate eligibility.
2. **Least privilege.** A user can access only the data and actions permitted by their role and assigned organisation scope.
3. **Traceability.** Material changes to important records must be attributable to an actor and timestamp.
4. **Relational integrity.** Use PostgreSQL constraints and transactions to protect related records.
5. **Build in phases.** The architecture should support the full roadmap without promising every PRD module in the initial pilot.

## 2. Scope and delivery strategy

The full PRD is the **long-term product scope**, not automatically the scope of the initial engagement. The initial pilot must have a separate written feature list, exclusions, acceptance criteria, timeline and payment milestones approved by the client.

### Suggested pilot scope

Subject to client approval, a small first release may include:

- Authentication and user profiles.
- Organisation, district, school and unit records.
- User assignments and role/scope enforcement.
- Basic member records.
- Online attendance with server-side geofence checks.
- Basic dashboards and reports.
- Foundation for audit history.

Do not silently include all advanced finance, inventory, full training progression, advanced reports, offline functionality, SMS/WhatsApp, native iOS or external integrations in the pilot. These should be separately specified and estimated.

### Not planned for the initial release

- Offline attendance: attendance requires internet access.
- Background location tracking: location is requested only when a user initiates attendance.
- Play Store release: Android APKs will be distributed directly to authorised users.
- Native iOS app: not currently in scope.
- Microservices or Kubernetes: start with a modular application and managed services.
- Unapproved third-party integrations or automatic approvals of sensitive actions.

## 3. Architecture

Use a **modular monolith for the application logic**, with Supabase providing the managed backend platform. Separate modules in code and database design, but do not split them into separately deployed microservices without a concrete need.

```text
                   ┌──────────────────────────┐
                   │   Admin Web Portal       │
                   │   React + TypeScript      │
                   └────────────┬─────────────┘
                                │
                   ┌────────────┴─────────────┐
                   │                          │
          ┌────────▼────────┐        ┌────────▼────────┐
          │ Android Mobile  │        │ Supabase Client │
          │ Expo + React    │        │ SDK / Auth      │
          │ Native          │        └────────┬────────┘
          └────────┬────────┘                 │
                   └──────────────────────────┘
                                │
                   ┌────────────▼─────────────┐
                   │     Supabase Platform    │
                   │                          │
                   │ Auth                     │
                   │ PostgreSQL + RLS         │
                   │ Database RPC / triggers  │
                   │ Edge Functions           │
                   │ Private Storage          │
                   └──────────────────────────┘
```

### Architectural responsibilities

- **React web portal:** administration, data-heavy screens, tables, filters, approval queues, reports and configuration.
- **Expo / React Native app:** mobile workflows for attendance, members, training, events and certificates.
- **Supabase Auth:** sign-in and user identity.
- **PostgreSQL:** source of truth for records, relationships, constraints and transactions.
- **Row Level Security (RLS):** row-level access control for API-exposed tables.
- **Database functions / RPC:** atomic, privileged business operations where data integrity depends on a single transaction.
- **Database triggers:** narrowly scoped audit or integrity actions where appropriate. Triggers must not create hidden, hard-to-debug business workflows.
- **Edge Functions:** trusted server-side orchestration, external APIs, messaging, or operations that should not run in the client.
- **Supabase Storage:** private documents, member photos and generated certificate files.

A separate FastAPI server is **not required for the initial architecture**. Re-evaluate this only if requirements emerge that justify a conventional application server, such as substantial Python-specific processing or a more complex service layer.

### Data flow rule

The clients may use the Supabase client SDK for ordinary operations **only where RLS and database grants are correctly configured**. Sensitive operations (for example, issuing a certificate or accepting attendance) must invoke trusted server/database logic. Do not rely on UI checks as authorization.

## 4. Technology stack

| Area | Choice | Responsibility |
|---|---|---|
| Admin web | React + TypeScript + Vite | Responsive admin portal |
| Android mobile | React Native + Expo + TypeScript | Mobile workflows and APK builds |
| Database | Supabase PostgreSQL | Relational source of truth |
| Authentication | Supabase Auth | Sign-in and session lifecycle |
| Authorization | Postgres RLS + grants + trusted functions | Enforce permissions and data scope |
| Geospatial | PostGIS if enabled/needed | Distance and geofence queries |
| File storage | Supabase Storage, private buckets | Documents, photos and certificate files |
| Server-side logic | PostgreSQL functions/RPC + Supabase Edge Functions | Atomic business logic and integrations |
| Database change management | Supabase CLI migrations | Versioned schema, policies, functions and seed data |
| Testing | Unit/integration tests for DB and application; Playwright for web flows | Regression and access-control checks |
| Version control | Git + GitHub | Branches, reviews and issue tracking |
| Android distribution | Expo EAS Build, APK profile | Direct distribution to authorised users |

Use TypeScript end-to-end for frontend/shared code. Avoid adding more infrastructure than the current phase needs. Add a background worker, queue or external service only when a real use case requires retries or long-running work.

## 5. Repository structure

Recommended structure for a single repository:

```text
hsga-platform/
├── apps/
│   ├── web/                         # React admin portal
│   └── mobile/                      # Expo / React Native Android app
├── packages/
│   └── shared/                      # Shared TypeScript types/schemas (optional)
├── supabase/
│   ├── config.toml                  # Supabase local project configuration
│   ├── migrations/                  # Ordered SQL migrations
│   ├── functions/                   # Edge Functions
│   └── seed.sql                     # Non-production development seed data
├── docs/
│   ├── architecture.md
│   ├── data-model.md
│   ├── permissions-matrix.md
│   ├── attendance-policy.md
│   └── decisions/                   # Architecture Decision Records (ADRs)
├── tests/                           # Cross-module test plans/fixtures if needed
├── .env.example                     # Placeholders only; no secrets
├── .gitignore
├── README.md
└── package.json                     # If using a workspace at repository root
```

Keep database schema, RLS policies, SQL functions and triggers in migrations so changes can be reviewed and deployed consistently. Do not depend on undocumented manual production-dashboard changes.

## 6. Local development setup

The repository's database-only Supabase foundation, macOS prerequisites,
local workflow, RLS checks and TypeScript type-generation command are
documented in [docs/supabase-development.md](./docs/supabase-development.md).

### Prerequisites

- Node.js LTS compatible with the selected Expo SDK.
- pnpm or npm; choose one package manager and commit its lockfile.
- Git.
- Supabase CLI and Docker-compatible runtime for local Supabase development.
- Expo Go for initial UI exploration; use an appropriate development/release build to validate real device behaviour and permissions.
- Android device or emulator for location testing.

### First-time setup

The exact commands depend on the package scripts committed to this repository. The expected workflow is:

1. Clone the repository and install dependencies using the repository's package manager.
2. Copy `.env.example` to the environment files used by the web and mobile apps; fill in local values.
3. Start local Supabase using the CLI/container runtime, or connect to a dedicated non-production Supabase project.
4. Apply migrations and seed development-only reference data.
5. Start the web app and Expo app using their package scripts.
6. Run tests before opening a pull request.

Common Supabase CLI commands (after the Supabase project is configured):

```bash
npx supabase start
npx supabase status
npx supabase db reset
npx supabase functions serve
```

`supabase db reset` is destructive to the local development database. Never run reset commands against production. If local Supabase is unavailable, a dedicated development project may be used, but it must contain test data only.

### Development data

- Use synthetic users, schools, members, coordinates and payments.
- Never copy real student, parent, financial or location data into local fixtures or screenshots.
- Do not commit `.env` files, access tokens, service keys or production exports.

## 7. Environment variables

Maintain separate environment configuration for web, mobile, local functions and hosted environments. Names below are examples to standardise during repository setup.

### Web (`apps/web/.env.local`)

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

### Mobile (`apps/mobile/.env` or Expo-supported environment configuration)

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

### Secret handling rules

- Publishable/anon client keys are designed to be used by clients; they are **not a substitute for RLS**.
- Never put a Supabase `service_role` or secret key in a React bundle, APK, public environment variable or Git repository.
- Store Edge Function secrets in the project's secrets manager/environment, not in source control.
- Use different projects/credentials for development, staging and production.
- Commit `.env.example` with placeholder values only.

## 8. Domain modules

The complete PRD describes the following domains. Implement each according to the signed phase scope.

| Module | Main responsibility | Important considerations |
|---|---|---|
| Identity & access | Authentication, profiles, roles, assignments | Server-enforced permissions and session handling |
| Organisation | Organisation/state, districts, schools, units | Hierarchical scope and unique identifiers |
| Members | Member profiles and school/unit association | Personal data minimisation and controlled changes |
| Unit leaders | Scout Master/Guide Captain assignments | Appointment and scope approval |
| Attendance | Sessions, check-ins, GPS evidence, corrections | Server-side geofence validation and duplicate prevention |
| Training & syllabus | Levels, requirements, evidence, verification | Configurable requirements and completion status |
| Badges & assessments | Eligibility, assessments and results | Record assessor, evidence and result history |
| Certification | Recommendation, verification, approval, issue, revoke | Unique number, QR verification and audit history |
| Finance | Fees, invoices, payments, receipts, expenses, adjustments | Atomic calculations and controlled reversals |
| Inventory | Items, purchases, transfers, issue, return, adjustment | Ledger-style movements; avoid silent stock overwrites |
| Vendors & procurement | Vendor records, purchase orders, invoices, payments | Sensitive tax/bank details and approval controls |
| Camps & events | Planning, participants, attendance and budgets | Event-level permissions and linked records |
| Projects | Objectives, activities, evidence, budgets and outcomes | Ownership, approvals and final reports |
| Documents | Attachments and expiry metadata | Private storage, access checks and retention rules |
| Reporting | State/district/school/finance/inventory/audit reports | Permission-aware filters and exports |
| Notifications | In-app and future email/SMS/WhatsApp messages | External costs, delivery failures and retries |
| Audit | Critical actions and before/after state | Restricted modification/deletion; retention policy |
| System settings | Session years, fees, geofences, templates and masters | Only authorised configuration changes |

## 9. Organisation model and authorization

### Hierarchy

```text
Organisation / State Branch
└── District
    └── School
        └── Unit
            ├── Unit Leader(s)
            └── Member(s)
```

The schema must also allow centrally scoped state officials and finance roles where authorised. Do not assume every user has exactly one role or one assignment unless HSGA confirms that restriction.

### Suggested foundational tables

Names are conceptual; final names and columns belong in `docs/data-model.md` and migrations.

- `organisations`
- `districts`
- `schools`
- `units`
- `profiles`
- `roles`, `permissions`, `role_permissions`
- `user_assignments` (user + role + scope)
- `members`
- `unit_leader_assignments`
- Domain tables for attendance, training, certification, finance, inventory and audit

Every scoped entity should be associated with its organisation and the applicable district/school/unit. Use foreign keys and appropriate uniqueness constraints. Prefer stable UUID primary keys; keep human-facing IDs (such as Member ID or school HSGAUID) as separately validated identifiers.

### Authorization layers

Every protected request should answer:

1. **Who is the caller?** Resolve identity from the authenticated Supabase session/JWT.
2. **May they perform this action?** Check the appropriate permission.
3. **Which records are in scope?** Enforce organisation/district/school/unit assignment.
4. **Which fields are restricted?** Avoid returning private finance, parent, emergency or banking fields to roles that cannot view them.
5. **Does the action require approval?** Enforce workflow state and separation of duties.

### RLS non-negotiables

- Enable RLS on all tables exposed through the Supabase API.
- Review database grants as well as RLS policies; they solve different parts of access control.
- Write policies for `SELECT`, `INSERT`, `UPDATE` and `DELETE` as applicable; do not assume a read policy secures writes.
- Derive authority from trusted assignments/relationships, not client-supplied `role`, `district_id`, `school_id` or `is_admin` values.
- Do not allow users to promote themselves, change their scope or approve their own restricted transactions.
- Test attempted cross-district and cross-school access explicitly.
- Keep secret/service-role keys strictly on trusted server-side infrastructure.

## 10. Attendance and geofencing

**Attendance is online-only.** Offline queues and sync-conflict handling are not part of the current requirement. The app should request foreground location only when the user initiates a check-in; it must not continuously track users in the background.

> **Built (24 Dec 2026):** HSGA does not need student attendance. Scout Masters and Guide Captains check in at their own school, and camps have a daily roll. See [docs/data-model.md](docs/data-model.md#attendance-leaders-check-ins). The rest of this section is the original plan; its safety rules still apply.

### Recommended flow

1. Authenticated unit leader selects the relevant session/member(s) and initiates attendance.
2. App requests foreground location permission if it has not already been granted.
3. App obtains a fresh location fix and records latitude, longitude, reported accuracy and location timestamp.
4. Client submits the attendance request with the target session/member and captured location evidence.
5. Trusted database/server logic resolves the caller's identity and authorisation, then fetches the approved geofence from the database.
6. Server validates session state, scope, freshness, accuracy and the distance rule.
7. Server prevents duplicates and records the accepted attendance plus audit event in a transaction. Rejected attempts may be logged according to the approved retention policy.
8. The client displays the server result; it must not display success before the server confirms the commit.

### Geofence policy

- Geofences must be configured by an authorised role and linked to the relevant school, camp or event.
- Radius is configurable. The PRD gives **100 metres as an example**, not a final fixed requirement.
- Define an accepted maximum location age and accuracy threshold with HSGA; do not invent these thresholds in production.
- Compute distance on the server/database using a consistent geographic method. PostGIS is preferred if it is enabled for the project and suits the deployment.
- Store the approved geofence version/coordinates or other sufficient evidence so later audits can explain which rule was applied at the time.
- Be explicit about the boundary condition (for example, `distance <= radius`).
- GPS is not proof against spoofing. Do not promise spoof-proof attendance. Consider mock-location risk signals and a reviewed exception process if HSGA requires stronger assurance.
- Provide an authorised correction workflow that requires a reason and preserves the original record/audit trail.

### Attendance data fields (suggested)

- Attendance record ID
- Session/event ID and member ID
- Submitted by / authenticated user
- Server timestamp (authoritative)
- Device/location timestamp where available
- Latitude and longitude
- Reported location accuracy
- Calculated distance and applicable geofence reference/version
- Result/status and reason code
- Correction/approval references if changed later
- Audit references

### Attendance edge cases

- Location permission denied or restricted.
- GPS disabled or location fix cannot be obtained.
- Approximate location only or reported accuracy exceeds policy.
- Location timestamp is stale or inconsistent.
- Coordinates are missing, malformed, out of range or non-finite.
- Device reports a position outside the configured radius.
- User's assigned school/unit differs from the selected attendance session.
- Session is not yet open, already closed or cancelled.
- Duplicate submission caused by double-tap, request retry or poor connectivity.
- Two requests arrive concurrently for the same member/session.
- User attempts to submit another person's attendance without permission.
- Geofence changes during an event/session.
- App is modified or mock location is used.
- Database/API fails after the user taps submit.

Expected behaviour: fail safely, show an understandable message, retain no false success state, and avoid duplicate writes. Enforce uniqueness and concurrency protection in the database rather than relying only on disabling a button.

## 11. Important data invariants

### Finance

- Do not directly overwrite or delete validated payments to correct mistakes; create controlled reversal/adjustment records.
- Keep money values in appropriate fixed-precision numeric types, never binary floating-point.
- Calculate outstanding balances from validated ledger records or maintain a cached value only if it is transactionally consistent.
- Use database transactions for payment creation, receipt issuance and related balance updates.
- Add idempotency protection to any retryable payment-recording action.
- Restrict finance tables and fields by role, with audit history for creation, changes, approvals, reversals and exports.
- Do not treat a payment record as proof that money was received through a payment gateway unless gateway verification exists.

### Inventory

- Treat stock movements as records: opening balance, receipt, transfer in/out, issue, return, loss/damage and approved adjustment.
- Do not silently overwrite a computed stock balance.
- Define when negative stock is blocked and which roles can approve exceptions.
- Use transactions to protect concurrent issues or transfers.
- Maintain links to purchase orders/vendors/schools/members when relevant.

### Certificates

- Use unique certificate numbers/IDs enforced by the database.
- Issue only after all mandatory requirements and approvals have passed.
- Keep lifecycle statuses and transitions explicit (for example: Draft → Recommended → Verified → Approved → Issued; Revoked only through an authorised workflow).
- QR verification should reveal only the minimum approved public fields and status; never expose private member profiles or finance data.
- Preserve original issuance and revocation history; a reissue/correction must remain traceable.

### Audit logs

- Record critical actor, timestamp, action, entity, reason, and before/after values when applicable.
- Capture failed/rejected critical attempts according to an agreed policy.
- Normal application roles must not update/delete audit records.
- Avoid storing passwords, access tokens, service keys or unnecessary sensitive data in logs.
- Define retention, access, export and backup requirements with HSGA; an append-only UI is not by itself a guarantee of immutability against privileged database operators.

### Documents

- Store document bytes in private object storage; store metadata and relationships in PostgreSQL.
- Enforce access checks for both metadata and file downloads.
- Validate upload size/type; do not trust only the file extension or client-provided MIME type.
- Use short-lived signed access links or an authenticated download flow.
- Define expiry, replacement, retention and deletion/archival rules.

## 12. Security and privacy requirements

The platform includes student/member personal data, parent/emergency contacts, location evidence, certificates and restricted financial records. Treat this as sensitive institutional data.

- Use HTTPS in deployed environments.
- Never embed privileged service-role/secret keys in mobile or web builds.
- Enable and test RLS and database grants for every API-exposed table.
- Validate all untrusted values on the server/database.
- Use secure authentication and session handling; define privileged-user MFA requirements with the client.
- Apply least-privilege roles and separation of duties for approvals.
- Use rate limits and abuse protection for sign-in and public certificate verification endpoints.
- Keep file buckets private unless a specific file is intentionally public.
- Collect location only for the attendance action and explain why it is required.
- Minimise personal fields collected and expose only what each role needs.
- Keep development/staging/production environments separate.
- Maintain backups and test restoration before go-live.
- Monitor errors and security-relevant events without logging secrets.
- Define data retention, export, correction and deletion/archival policies with HSGA before onboarding real users.
- Verify the client's data-residency, procurement, privacy and contractual requirements before selecting production hosting and signing off the deployment.

## 13. Edge cases and failure handling

| Area | Edge case | Expected handling |
|---|---|---|
| Authentication | Expired/invalid session | Require re-authentication; do not retry privileged action as anonymous |
| Authorization | User changes a URL or ID to access another district | Deny at database/API layer; record security event where appropriate |
| Organisation | School moved to another district | Use an authorised workflow; preserve history and validate linked records |
| Member | Duplicate member registration | Enforce agreed unique identifiers and provide a safe duplicate-review flow |
| Attendance | Outside geofence | Reject; return reason; do not create a successful attendance record |
| Attendance | Duplicate/concurrent request | Database unique constraint/idempotency; return existing result or a duplicate response safely |
| Attendance | Location is stale/inaccurate | Ask user to retry or route through the approved exception process |
| Attendance | Network timeout after server commit | Client may retry with idempotency; server must avoid duplicate records |
| Finance | Duplicate payment request | Idempotency and transaction constraints |
| Finance | Payment correction/refund | Reversal/adjustment workflow, approval and audit trail |
| Finance | Concurrent edits to invoice/balance | Transactional consistency and appropriate locking/constraints |
| Inventory | Two users issue the last item simultaneously | Transactional validation; never allow an invalid stock balance silently |
| Certificate | Two requests issue the same certificate number | Database uniqueness and atomic issuance |
| Certificate | Certificate revoked or corrected | Public verification shows current status; preserve history |
| Storage | Upload succeeds but metadata save fails (or vice versa) | Handle orphaned files/records and retries with cleanup strategy |
| Reporting | User requests a report outside their scope | Apply the same scope restrictions to queries and exports |
| External API | Email/SMS/WhatsApp provider fails | Retry safely, log delivery state and never roll back committed core data solely due to notification failure |
| Deployment | Migration fails | Stop deployment, inspect failure and use a reviewed recovery/forward-fix plan |

All user-facing errors should be understandable and should not expose stack traces, SQL details, credentials or private records.

## 14. Testing strategy

Prioritise tests for data integrity and permissions, not only successful UI paths.

### Required test categories

- **Unit tests:** validation, distance-policy helpers, status transitions and calculations.
- **Database tests:** constraints, transactions, uniqueness, RLS policies, grants, triggers and RPC functions.
- **Integration tests:** authenticated client → database/server operation → expected record and audit event.
- **Authorization tests:** each role's allowed/denied actions across state, district, school and unit scopes.
- **Attendance tests:** boundary radius, inaccurate/stale location, duplicate and concurrent submits, session closed, bad coordinates and network retry.
- **Finance tests:** partial payment, overpayment policy, reversal, refund/adjustment, concurrent update and retry.
- **Inventory tests:** receipt, transfer, issue, return, adjustment and concurrent stock changes.
- **Certificate tests:** missing requirement, missing approval, duplicate issuance, revocation and privacy of QR endpoint.
- **Web E2E tests:** major admin workflows and permission-aware reports.
- **Mobile device tests:** location permission states, GPS disabled, denied location, successful/outside-geofence check-in and APK upgrade.
- **Operational tests:** backup restoration, migration from a clean database and monitoring/alert verification.

### Minimum release gate

Do not release a build if a non-authorised user can read another school's/district's data, access finance tables, forge an accepted attendance result, issue an unapproved certificate or alter critical records without the required audit history.

## 15. Development workflow and conventions

- Create small, task-focused branches; use pull requests even for a two-person team.
- Keep the main branch deployable.
- Commit the lockfile and database migrations.
- Never modify an already-applied shared migration as the way to ship a schema change; add a new migration.
- Add tests with each change to business rules or permissions.
- Keep the shared client-side types/schema package free of secrets and server-only code.
- Use consistent naming and UTC/server timestamps; display dates in the user's expected local timezone.
- Use stable IDs for relationships and pagination; do not assume display names are unique.
- Make retryable mutations idempotent where duplicate actions would be harmful.
- Record important design choices in `docs/decisions/` as short Architecture Decision Records.
- Update this README and the permissions matrix when product behaviour changes.

### Pull request checklist

- [ ] Scope matches an approved issue/requirement.
- [ ] Database changes include migration(s).
- [ ] RLS, grants and scope checks are reviewed.
- [ ] Sensitive data is not exposed in responses, logs or storage.
- [ ] Relevant automated tests pass.
- [ ] Loading, empty, success, denied and error states are handled.
- [ ] Documentation and environment examples are updated.
- [ ] No secrets, production data or unrelated files are included.

## 16. Deployment and APK distribution

### Web portal

Deploy the React web app to a suitable HTTPS host. Use separate staging and production environments, and configure only the corresponding Supabase URL and publishable client key in the frontend build.

### Android app

- Use Expo EAS Build to produce an **APK** suitable for direct installation, rather than a Play Store AAB-only artifact.
- Distribute the APK/download link only to authorised users.
- Keep the Android application ID/package name and signing credentials stable across releases.
- Provide a simple release note and version number with each build.
- Test installation and update from the previous released version on real devices.
- Make clear that users may need to permit installation from the supplied source under Android's settings.
- Do not distribute development builds or builds configured with debug-only credentials as production releases.

Direct APK distribution means the team is responsible for managing access to the download, communicating updates and helping users install upgrades. It does not remove the need for authentication or server-side authorisation.

### Database and secrets

- Deploy reviewed migrations to staging first.
- Test critical workflows and access-control boundaries in staging.
- Deploy to production only after approval and backups are verified.
- Store server-side secrets in Supabase project secrets or an appropriate secrets manager.
- Maintain a written rollback/recovery plan. For irreversible data changes, prefer a forward-fix plan and tested backup recovery over assuming code rollback is enough.

## 17. Delivery roadmap

The full PRD proposes eight phases. They are roadmap stages, not a statement that all are included in the initial budget.

| Phase | Focus | Example deliverables |
|---|---|---|
| 1. Foundation | Project setup, data model, authentication and permissions | Migrations, session handling, role/scope model, audit foundation |
| 2. School & member management | Organisation hierarchy, schools, units, leaders and members | CRUD workflows, validation, scoped lists and detail pages |
| 3. Attendance & training | Online GPS attendance, geofence and training records | Server-side validation, duplicate protection, basic attendance reporting |
| 4. Certification | Progression, verification and issuance | Approval workflow, certificate identifier and QR verification |
| 5. Finance | Fees, invoices, payments, receipts, expenses and adjustments | Finance permissions, ledger-safe operations and reports |
| 6. Inventory & vendors | Stock, uniforms, procurement and vendors | Stock movement ledger, purchase/issue workflows |
| 7. Camps/events/projects | Planning, participation, evidence and reports | Event attendance, budgets, project submissions and approvals |
| 8. Hardening & expansion | Advanced reports, integrations, notifications and operational checks | Security review, performance, backup/restore, support handover |

### Suggested priority groups from the PRD

- **P0 (must-have in the target MVP):** authentication, RBAC, organisation hierarchy, schools, members, unit leaders, GPS attendance, audit logs, restricted finance, fees/payments/outstanding, certificates and basic reports.
- **P1 (high):** syllabus progression, badges, camps/events, inventory, vendors, documents, notifications and advanced reports.
- **P2 (later):** advanced analytics, external integrations, automated communications, richer offline capability and configurable workflow builder.

The contracted pilot may be narrower than this P0 list. Confirm with the client before implementation.

## 18. Definition of done

A feature is not complete merely because its UI works. It is done when:

- Its requirements and acceptance criteria are agreed.
- Database schema and migrations are versioned.
- Relevant RLS policies, grants and scope checks exist and are tested.
- Validation and failure states are handled.
- Important mutations are transactional and idempotent where required.
- Sensitive changes have the expected audit history.
- Tests cover success, rejection and important edge cases.
- No secrets or real personal data are committed.
- The feature works in the target staging environment.
- Documentation and client handover notes are updated where necessary.

## 19. Decisions to confirm with HSGA

Record these in a decision log instead of making silent assumptions.

1. **Pilot scope:** which exact modules and workflows are part of the initial fixed fee?
2. **Authority model:** can users hold multiple roles or assignments? Who can create and disable accounts?
3. **Geofence rules:** exact radius per school/event, minimum acceptable GPS accuracy, location freshness window, boundary treatment and exception approvals.
4. **Attendance session rules:** who can take attendance, whether leaders mark one student or a group, session windows, edits and correction approvals.
5. **Student/member identifiers:** source and uniqueness of HSGA Member ID, school HSGAUID and migration of existing registers.
6. **Certification rules:** authoritative syllabus version, mandatory requirements, certificate templates, signatory/seal, numbering and revocation rules.
7. **Finance rules:** fee configuration, payment evidence, refunds, reconciliation and who approves corrections.
8. **Privacy and retention:** required personal fields, guardian access if any, data retention, archival/export/deletion rules and incident contacts.
9. **Hosting/data governance:** approved hosting region, backup retention, recovery expectations, procurement/security requirements and data ownership.
10. **Operations:** who manages users, geofences, backups, support requests and releases after handover?
11. **Distribution:** how authorised APK users receive updates and how lost/retired devices or former users are handled.
12. **Acceptance and warranty:** acceptance tests, warranty duration, bug definition, exclusions and change-request process.

## 20. Official documentation

Use official documentation for implementation details and keep dependencies aligned with the versions chosen by the repository.

- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/) — foreground location permissions and location fixes.
- [Expo APK builds](https://docs.expo.dev/build-reference/apk/) — build APKs for direct Android installation.
- [Expo internal distribution](https://docs.expo.dev/build/internal-distribution/) — sharing internal builds.
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) — database access policies.
- [Supabase PostGIS](https://supabase.com/docs/guides/database/extensions/postgis) — geographic distance and location queries.
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions) — server-side TypeScript functions.
- [Supabase Local Development](https://supabase.com/docs/guides/local-development) — local stack and CLI workflow.

---

## Source and scope note

This document is based on the supplied **HSGA Digital Management & Operations Platform PRD, version 1.0 dated 2 September 2026**, plus implementation decisions discussed for this repository: React web portal, Expo/React Native Android app, Supabase backend, online-only attendance and direct APK distribution. Where implementation details are recommendations rather than explicit PRD requirements, they should be confirmed through an architecture decision or with HSGA before production use.
