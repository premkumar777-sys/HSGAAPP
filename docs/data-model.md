# Initial data model

The foundation supports multiple organisations and districts without
hardcoding an initial district. The initial deployment can create one
organisation and district through a reviewed provisioning operation, while
the same schema can represent more later. UUIDs are database-generated
primary keys; human-readable `code` values are separate, unique identifiers.

## Entities and relationships

```text
auth.users 1──1 profiles
     │
     └──< user_assignments >── roles >──< permissions
                                  │
                                  └──< role_permissions >── permissions

organisations 1──< districts 1──< schools 1──< units
      │                 │             │             │
      └─────────────────┴─────────────┴─────────────┘
             user_assignments (organisation/district/school/unit scope)

organisations 1──< audit_events
```

- `organisations`: one row per governing organisation; unique organisation
  code.
- `districts`: belongs to an organisation; district code is unique within
  that organisation.
- `schools`: belongs to a district and its organisation; school code is
  unique within its district.
- `units`: belongs to a school, district and organisation; unit code is
  unique within its school.
- `profiles`: one row per `auth.users.id`; only a display name is included
  at this stage. An Auth trigger creates the row without copying untrusted
  user metadata.
- `roles`, `permissions`, `role_permissions`: normalized role/permission
  catalog, allowing a role to have multiple permissions and an assignment
  to give a user multiple roles.
- `user_assignments`: connects an Auth user, role and organisation scope.
  Nullable district/school/unit IDs express organisation-, district-,
  school- or unit-level assignment. A check requires the IDs to form a
  contiguous hierarchy; composite foreign keys ensure every level belongs
  to the preceding parent. Duplicate user/role/scope assignments are
  prevented with `UNIQUE NULLS NOT DISTINCT`.
- `audit_events`: append-only to application server credentials, with
  optional actor, organisation, entity and JSON details. It deliberately
  has no client-facing read/write policy or client table grant.

The hierarchy uses composite unique keys and foreign keys to prevent a
school or unit from being linked to a different organisation/district than
its declared parent. Scope and actor indexes support assignment lookup and
audit filtering. Additional indexes should be driven by later workload and
query plans rather than pre-added for unimplemented modules.

## Permission and row-scope rules

Roles follow PRD v1.0 §6 (migration `20261219120000_prd_roles_and_permissions`).
They are catalog entries, not privileged accounts. Each role has a
`scope_level`, and a trigger on `user_assignments` rejects an assignment whose
scope depth does not match it (SQLSTATE `23514`):

| Role code | PRD role | Scope level | Permissions |
|---|---|---|---|
| `super_admin` | Super Admin | organisation | every permission |
| `state_official` | State Officials | organisation | hierarchy read |
| `secretary` | Secretary | organisation | hierarchy read, finance (see "Finance") |
| `treasurer` | Treasurer | organisation | hierarchy read, finance (see "Finance") |
| `district_official` | District Officials | district | hierarchy read |
| `school_coordinator` | Principal / School Coordinator | school | hierarchy read |
| `scout_master` | Scout Master | unit | hierarchy read |
| `guide_captain` | Guide Captain | unit | hierarchy read |
| `member` | Scouts / Guides | unit | none yet |

"Hierarchy read" is `organisations.read`, `districts.read`, `schools.read` and
`units.read`. `users.manage` and `audit.read` belong to Super Admin only.
Finance permissions follow HSGA's answers of 24 Dec 2026; see "Finance".

The RLS check intersects permissions with the assignment scope. Changing a
catalog mapping or assigning a role is a trusted administrative operation,
never an authenticated-client write.

RLS calls `private.has_permission`, a `SECURITY DEFINER` SQL helper with a
fixed `search_path`. It uses the authenticated subject (`auth.uid()`),
database-side role/permission joins and requested row's actual hierarchy
IDs. It never trusts a role or scope supplied in request parameters or
user-editable Auth metadata. A scoped user can read necessary ancestor rows
within their organisation for context, but only reads descendants inside
their assigned branch. A missing login, assignment or permission yields
denial. The helper also checks `private.is_active_user`, which reads
`auth.users` under a fixed search path and rejects soft-deleted users and
users whose `banned_until` is in the future. This applies to hierarchy,
catalog, profile and assignment policies, so an otherwise valid but revoked
JWT cannot continue reading these tables until token expiry.

User administration (migration `20261219130000_user_administration`) runs
through `SECURITY DEFINER` functions that each check `users.manage` for the
organisation with `private.has_permission`, then write an `audit_events` row in
the same transaction: `assign_role`, `revoke_role` (an administrator cannot
remove their own role), `list_organisation_users` and `can_manage_users`.
`profiles.must_change_password` marks accounts created with a temporary
password; only `complete_password_change()` clears it. Clients still have no
write grant on `user_assignments` or `audit_events`.

Authenticated table grants are intentionally narrower than the trusted
server grants:

| Table | Authenticated client | Trusted server |
|---|---|---|
| Organisation hierarchy | Scoped `SELECT` only | Provision/update as required |
| Role and permission catalogs | `SELECT` only | Catalog maintenance |
| Profiles | Own-row `SELECT`; own `display_name` update | Account lifecycle |
| User assignments | Own-row `SELECT` only | Assign/revoke roles and scopes |
| Audit events | No table privilege or policy | `SELECT` and `INSERT`; no update/delete |

The Auth profile trigger is a narrow system operation. Other privileged
changes and any future role/scope-management workflow must run through
trusted server-side code or reviewed database migrations with their own
authorization, validation and audit behavior. A Supabase service-role
credential bypasses RLS: keep it off web/mobile clients and use it only in
trusted infrastructure.

This is a foundation, not a complete security certification. Before
production use, review the policies, grants, trusted provisioning path,
secrets handling, operational access and audit-retention requirements.

## School master and organisation management

Migration `20261219140000_school_master.sql` adds the PRD §9 school profile
and write access to the hierarchy.

- **Schools** have `status` (`pending` → `approved`). Approval issues a
  permanent `hsgauid` that is never changed or reused. Profile fields:
  UDISE code (11 digits), board, address, mandal, PIN, latitude/longitude
  and attendance radius (10–2000 m), principal, coordinator, contact
  phone/email, MOU number/date. The database enforces the formats.
- **Units** have a `wing`: `scouts` or `guides`.
- Clients still cannot write these tables directly. All writes go through
  functions that check the permission and record an audit event with the
  old and new values of the changed fields: `create_district`,
  `update_district`, `create_school`, `update_school`, `approve_school`,
  `create_unit`, `update_unit`.
- Write checks use `private.has_permission_over`, which needs the
  assignment to cover the target exactly. A school-level user can read
  their district but cannot add schools to it.

| Permission | Roles |
| --- | --- |
| `districts.manage` | Super Admin |
| `schools.manage` | Super Admin, State Official, District Official (own district), School Coordinator (own school, edit only) |
| `schools.approve` | Super Admin, State Official |
| `units.manage` | Super Admin, State Official, District Official, School Coordinator |

Open questions for HSGA:

1. HSGAUID format. The placeholder is `HSGA-TG-S-000001`.
2. Who approves schools: State Officials as well as Super Admin, or
   District Officials too?
3. Whether Scout Masters / Guide Captains may edit their own unit.
4. PRD §9 also lists affiliation status, effective dates, unit strength and
   classes/sections. They are not modelled yet: unit strength will come
   from member records, and the rest needs HSGA's definitions.

### Adding schools from Excel

`/schools/upload` (Super Admin) reads the sheet HSGA fills in
(`apps/web/public/HSGA-schools-and-leaders.xlsx`, made by
`scripts/school-sheet/make.py`): one row per school with its coordinator,
Scout Master and Guide Captain, and a second sheet for officials.

- The file is read in the browser (`apps/web/src/lib/xlsxRead.ts`, no
  library) and is not uploaded or kept anywhere.
- `apps/web/src/lib/schoolSheet.ts` checks every row and lists the mistakes.
  Nothing is saved while there is one. Warnings (no location, no coordinator,
  an unknown district) do not stop it.
- "Add all" (`importService.ts`) uses the same functions as the pages:
  `create_district`, `create_school`, `approve_school` (can be unticked),
  `create_unit`, and `admin-create-user` or `assign_role`. So the same
  permissions, checks and audit log apply, and there is nothing extra on the
  server.
- What is already there is matched by name (districts, schools, units) and by
  email and role (people), and left as it is. The same file can be uploaded
  again to add only what is missing. It does not change an existing school.
- The temporary passwords are shown once, with a list to save.

## Members

Migration `20261219150000_members.sql` adds the member / student master
(PRD §10).

- **`members`**: one row per Scout/Guide, always in one unit. Fields:
  permanent HSGA Member ID (`member_code`, issued at registration), name,
  gender, date of birth, class, section, academic year, joined on, valid
  until, status (`active` / `inactive`), consent (`guardian` under 18,
  `self` at 18+, with who recorded it and when), and the linked app
  sign-in (`user_id`).
- **`member_contacts`**: parent/guardian, emergency contact and address.
  Restricted (PRD §29): no client can select the table. Staff read it
  through `get_member_contacts`, which writes a `member_contacts.viewed`
  audit event every time. Edits are audited with the changed field names
  only, never the values.
- Registration (`create_member`) needs recorded consent, and guardian
  name and phone for members under 18.
- `update_member` edits, transfers (the caller must manage both units;
  the member's app sign-in follows them) and deactivates.
- **Student sign-in is switched off** (HSGA, 23 Dec 2026: students do not
  need a login). The `create-member-login` function refuses every request,
  the portal hides "Create app sign-in" and the app asks only for an email.
  To bring it back: set the function secret `MEMBER_LOGINS=on` and set
  `MEMBER_LOGIN_ENABLED` to true in `apps/web/src/lib/features.ts` and
  `apps/mobile/src/lib/memberLogin.ts` (new APK needed). How it works when on:
- App sign-in: the `create-member-login` Edge Function creates an Auth user
  `<member id lowercase>@members.hsga-tg.invalid` with a temporary
  password shown once, and calls `link_member_account` (service role only)
  to link it, assign the `member` role at the unit and audit it.
- Members read only their own record; `my_member_record()` adds their
  unit, school and district names for the mobile profile.

| Permission | Roles |
| --- | --- |
| `members.read` | Super Admin, State Official, District Official, School Coordinator, Scout Master, Guide Captain |
| `members.manage` | Super Admin, District Official, School Coordinator, Scout Master, Guide Captain |
| `members.contacts.read` | Same as `members.manage` |

Open questions for HSGA:

1. Member ID format. The placeholder is `HSGA-TG-M-000001`. Should the
   number restart each year?
2. How consent is evidenced: a confirmation by the leader (current), or a
   signed form that must be uploaded?
3. Which member fields are required, and does registration need approval
   (PRD §27)?
4. Membership validity and renewal rules (PRD §26).
5. Should Secretary/Treasurer see member records (for fees)?
6. Photograph: comes with the documents/uploads module.

## Attendance (leaders' check-ins)

Scout Masters and Guide Captains check in from the mobile app when they
reach their school (migration `20261224090000`). There is no student
attendance: HSGA does not need it, so the rolls, their tables, functions,
screens and figures were removed on 24 Dec 2026. The PRD (§11) asked for it;
HSGA's written confirmation is still to come. The **camp roll stays**: it
keeps track of the children at a camp (see "Camps and events").

The phone's location is read once, when the leader taps "Check in"; it is
never tracked in the background. No QR code (decided 23 Dec 2026).

- **`leader_check_ins`**: one row per check-in or refused attempt: the
  leader and their units (names as they were), the school, the server's date
  and time, the phone's own time, location, accuracy, whether the phone
  reported a mocked location, the school's location and radius as they were,
  the distance the server computed, and the result (`inside`, `outside`,
  `no_location`, `no_geofence`). `proven` is worked out by the database:
  inside, not mocked and not refused.
- **`attendance_settings`**: the organisation's policy: `warn` (accept and
  mark) or `block` (refuse) outside the area, and the default radius for
  schools without their own. The camp roll follows the same policy.

Rules, all enforced in the database (nobody writes the table directly):

- `check_in(school, location)`: only someone who leads a unit at that school
  (Scout Master or Guide Captain). The date and time are the server's, so
  there are no late or back-dated check-ins, and it needs signal.
- Once a check-in is proven, tapping again that day returns the same one.
  Someone who tapped too early can check in again when they arrive; at most
  10 tries a day per school. Two taps at once count once.
- **Days:** a day counts as "at school" if any check-in that day is proven,
  otherwise as "to look at" (called `days_to_check` in the database).
  Refused attempts count as neither. `leader_attendance(from, to)` gives one
  line per leader, including leaders who never checked in.
- Everyone sees the check-ins of the schools in their area; a leader sees
  only their own.
- The app takes the reading again if the leader waits more than two minutes
  before sending it.

| Permission | Roles |
| --- | --- |
| `attendance.read` | Super Admin, State Official, District Official, School Coordinator, Scout Master, Guide Captain (own only) |
| `attendance.check_in` | Scout Master, Guide Captain (the Super Admin holds every permission, but checking in needs a unit at the school) |
| `attendance.review` | Super Admin, District Official, School Coordinator: they get the alerts |
| `attendance.configure` | Super Admin |

The web portal (Attendance) shows Today, Leaders (days in a period),
Check-ins (each one with its distance) and Settings.

Notifications (PRD §22): a check-in from outside, without a location or with
a mocked one creates a notification for every active user who holds
`attendance.review` there, at most once a day per leader, never for the
leader. Users read and mark only their own (`notifications`,
`mark_notifications_read`); nobody writes them directly.

The open questions for HSGA are in
[hsga-questions-and-limits.md](hsga-questions-and-limits.md).

## Training: syllabus, progress and badges

Syllabus progression (PRD §12) and proficiency badges (PRD §13). The
syllabus is configuration, stored as separate competencies, not PDF text.

- **`training_levels`**: HSGA's levels in order. Every organisation starts
  with Praveshika (3 months), Komal Pad (6), Dhruv Pad (9), Gurupadh (12)
  and Rajya Puraskar (6); the Super Admin can rename them, change the
  duration or take one out of use.
- **`training_requirements`**: each level's requirements, with a category
  (scouting knowledge, knots and lashings, first aid, pioneering, fire and
  cooking, estimation, mapping, signalling, hikes, projects, exercise and
  yoga, proficiency badges, other), instructions, whether it is mandatory
  and whether it needs state approval after district verification. **No
  real requirements are loaded**: HSGA must supply them. Local development
  adds a few labelled "Demo:".
- **`member_requirement_progress`**: one row per member and requirement:
  `in_training`, `submitted`, `verified`, `approved` or `rework`, with the
  completion date, assessor, score (0–100), trainer notes, and who
  submitted, verified and approved it (with name snapshots). "Not started"
  is the absence of a row.
- **`badges`**: the badge list. Every organisation starts with the 19
  badges named in the PRD; each can need state approval (default) or be
  issued on district verification.
- **`member_badges`**: one row per member and badge: `not_passed`,
  `submitted`, `verified`, `issued` or `rework`, with the assessment date,
  examiner, result and evidence note. Issuing assigns a badge number
  (`HSGA-TG-B-000001`) and the issue date.

Workflow, all enforced in the database:

- The unit leader records progress and badge results in the mobile app
  (`record_training_progress`, `record_badge_assessment`) for active
  members of their unit. Submitting needs the completion date, which cannot
  be in the future. A failed badge is kept as "not passed" and can be
  re-assessed.
- A District Official verifies or sends back (`decide_training_progress`,
  `decide_badge`); sending back needs a reason, which the leader sees. A
  State Official then approves where the requirement or badge needs it.
- Nobody verifies their own submission, and the approver is never the
  submitter or the verifier (this applies to the Super Admin too).
- Once verified, the leader can no longer change it.
- A level is complete when every mandatory requirement in use is verified,
  or approved where approval is needed.
- The web portal (Training) shows each official the items waiting for
  them (`training_queue`), with a count on the dashboard, and lets the
  Super Admin edit the syllabus and the badge list. Member records show
  each level's progress and the badges.
- Everyone in the organisation can read the syllabus and badge list;
  progress and badges are visible to the member and to officials whose
  scope covers the member. Every change is audited.

| Permission | Roles |
| --- | --- |
| `training.read` | Super Admin, State Official, District Official, School Coordinator, Scout Master, Guide Captain |
| `training.record` | Super Admin, School Coordinator, Scout Master, Guide Captain |
| `training.verify` | Super Admin, District Official |
| `training.approve` | Super Admin, State Official |
| `training.configure` | Super Admin |

Photos and attachments (evidence) come with the documents module. Officials
are not notified per item, to avoid noise; the dashboard shows the count.

Open questions for HSGA:

1. The requirements of each level (the syllabus content), with which are
   mandatory and which need state approval.
2. Who verifies and who approves: district officials and state officials,
   or separate examiners / a testing board (a new role)?
3. Is there a score, and on what scale (currently optional, 0–100)? A pass
   mark?
4. Do Scouts and Guides (and Cubs/Bulbuls) follow the same levels?
5. Must levels be completed in order, and is there a minimum time at each
   level (the durations above) before the next?
6. How should a mistake in a verified or approved record be corrected, and
   by whom?
7. Badge number format, and which badges need state approval.

## Certificates

PRD §14. A certificate is issued for a syllabus level once the member has
completed it. Badges keep their own badge numbers (see Training) and do not
get a separate certificate for now.

- `certificate_templates`: one per level, with the title, the wording (with
  placeholders such as `{member_name}`, `{unit_name}` and
  `{completion_date}`), the signatory's name and designation, and whether
  state approval is needed after district verification (on by default).
  The Super Admin edits them on the web portal (Certificates → Templates).
- `certificates`: one per member and level, except revoked ones. Status
  moves recommended → verified → issued, or back to the leader (`rework`,
  with a reason); an issued certificate can be revoked.
- A unit leader recommends a member (`recommend_certificate`, from the
  member record on the web or the member's Training page in the app). The
  server refuses unless every mandatory requirement of the level is
  complete; the completion date is the last requirement's date.
- A District Official verifies (`decide_certificate`); a State Official
  approves where the template asks for it. Nobody decides their own
  recommendation, and eligibility is checked again at every step.
- On issue the server gives it a number (`HSGA-TG-C-2026-000001`, one
  sequence across years), a random verification code, and freezes the
  printed details (`snapshot`): later changes to the member or template do
  not change an issued certificate.
- Corrections: a State Official reissues (the original is revoked and a new
  certificate with a new number is issued from current records) or revokes,
  each with a reason. Every step is audited.
- Printing: the web portal renders an A4 landscape certificate with a QR code
  (Print / save as PDF in the browser). No PDF files are stored.
- Public check: the QR code opens `/verify/<code>` on the web portal, with no
  sign-in. `verify_certificate` returns only what is printed on the
  certificate (title, name, level, number, dates, organisation) and whether
  it is valid, revoked or replaced. Codes are random, so certificates cannot
  be listed by guessing.
- Members see their own certificates in the app (ID & Certificates), with the
  QR code; leaders and officials see the members in their scope.

| Permission | Roles |
| --- | --- |
| `certificates.read` | Super Admin, State Official, District Official, School Coordinator, Scout Master, Guide Captain |
| `certificates.recommend` | Super Admin, School Coordinator, Scout Master, Guide Captain |
| `certificates.verify` | Super Admin, District Official |
| `certificates.approve` (also revoke and reissue) | Super Admin, State Official |
| `certificates.configure` | Super Admin |

The QR address comes from `VITE_PUBLIC_PORTAL_URL` (web) and
`EXPO_PUBLIC_PORTAL_URL` (app); set both to the live portal address before
release.

Open questions for HSGA:

1. Is showing the member's full name on the public check page acceptable
   (most members are minors)? Alternative: initials only.
2. Who signs each certificate, and do they want printed signature and seal
   images (to be uploaded once the documents module exists)?
3. Certificate number format.
4. Must levels be completed in order before a certificate is issued?
5. Are certificates also needed for badges, camps and events?
6. Does each level need state approval, or is district verification enough
   for some levels?

## Audit log

PRD §23. Every write in the system already records an `audit_events` row
(who, when, what, which record, and the old and new values or reason). The
Audit log page on the web portal is where they are read.

- Only holders of `audit.read` at organisation level (the Super Admin) can
  read it, through `search_audit_events`, `export_audit_events` and
  `audit_filter_options`. The table itself has no client access, and no
  one, the Super Admin included, can edit or delete an entry.
- Filters: dates (Indian Standard Time, inclusive), who acted, area (the part
  of the action before the dot, such as `member` or `certificate`) and one
  record (the "Audit history" links on member and certificate pages). Pages
  of 50, newest first.
- Each entry shows the person's current roles, a readable name for the
  record and the changed fields (before and after).
- CSV export of up to 5,000 filtered entries. Each export is itself recorded
  (`audit.exported`, with the filters and the number of rows). Cells that a
  spreadsheet would run as a formula are escaped.
- Not recorded yet (PRD lists them "where available"): device, IP address and
  session details, and sign-in and failed sign-in events, which Supabase Auth
  keeps in its own log.

Open question for HSGA: should State Officials also read the audit log (for
their own area), or only the Super Admin?

## Reports

PRD §21 (basic reports) and §36. The Reports page on the web portal has a
summary, four registers and a camps report, each saved as PDF, Excel or CSV.

- The report functions run with the caller's own access (row-level
  security), so everyone sees only their area: the Super Admin and State
  Officials the state, a District Official their district, a School
  Coordinator their school, a unit leader their unit.
- **Summary** (`report_summary`): per district, school or unit (the page picks
  the most useful level for the person): schools, units, active members
  (Scouts / Guides), members with at least one level complete, badges and
  certificates issued.
- **Member register** (`report_member_register`): each member's placement,
  class, status, levels completed and highest level, badges and certificates
  issued.
- **Leader attendance**: each leader's days at school in the chosen dates
  (India time), and every check-in with its distance.
- **Badges** (`report_badge_register`) and **Certificates**: the registers.
- Everything except leader attendance and camps is as of today.
- Exports never include date of birth, guardian or emergency contacts. Each
  export is recorded in the audit log first (`log_report_export`:
  `report.exported` with the report, filters and number of rows); if that
  fails, nothing is downloaded.
- **Formats** (`apps/web/src/hooks/useReportExport.ts`), also used by the
  audit log; the format is recorded with the export's filters:
  - PDF: an A4 landscape page printed by the browser ("Save as PDF"), with
    the letterhead, area, dates, who made it and page numbers. Wide reports
    print fewer columns; Excel and CSV have them all. The browser draws the
    text, so Telugu and Hindi names print correctly.
  - Excel: a real .xlsx written by `apps/web/src/lib/xlsx.ts` (no library),
    with dates and numbers as such, filters, and an About sheet. Text is
    never stored as a formula.
  - CSV: as before, with formula characters made safe.
  - The list of check-ins is logged as `leader_attendance` with
    `view: check-ins`.
- **Camps and events** (tab shown with `events.read`): one line per event on
  any day of its own date range (the last 12 months and everything planned,
  by default), with status, camp head, staff, registrations, camp rolls,
  attendance % (present out of all marks) and when the final report came in.
  - Built from `list_events` and `event_detail`, so each person sees only the
    events they can open, and roll figures only for events they run.
  - The final report's text, participants' names and emergency contacts are
    not in the report; they stay on the event's page.
  - It loads each event in turn, six at a time. If there are ever hundreds,
    move it to one database function and give it its own name in
    `log_report_export`.
- School fees and expenses are exported from the Finance page. Not yet: project reports, which come with those
  modules.

Open questions for HSGA:

1. Which reports do state and district offices send regularly, and in what
   layout (so the exports can match)?
2. Is the academic year (June to April) the usual reporting period?

## Sign-in security

PRD §22 (failed login / security alert), §23 and §35.

- Every successful sign-in and sign-out, on the web portal and the app, is
  in the audit log under "Sign-in & security", with the network address and
  browser or device (`record_sign_in`, `record_sign_out`). The apps record
  it as the signed-in user, so nobody can record an event for someone else.
- Each wrong password for a known account is in the audit log too, with no
  actor ("Not signed in"). The sign-in screens report it through
  `record_failed_sign_in`, which can be called before sign-in. It never says
  whether the account exists, and never stores what was typed for an account
  that does not exist. Reports are capped at 50 per network address per 10
  minutes; attempts are kept 90 days.
- **Alerts:** 5 wrong passwords for one account within 15 minutes notify the
  account owner and the administrators over that account (users.manage:
  today the Super Admin), at most once an hour. The administrator's alert
  opens that account's sign-in history. 20 attempts for accounts that do not
  exist from one network address alert the organisation's administrators.
- Password changes are audited (`auth.password_changed`).
- Passwords must be at least 10 characters, on the server as well as in the
  apps. **On the hosted project, set "Minimum password length" to 10 under
  Authentication > Providers > Email**; `config.toml` covers only local
  development.
- Limits, because of the Supabase free plan: Supabase Auth's hook on password
  checks is a paid (Teams) feature, and triggers on its tables are not
  allowed, so failed attempts are reported by our sign-in screens. Someone
  calling the Supabase sign-in API directly is not recorded; Supabase Auth's
  own per-address rate limit still slows them down. Accounts are not locked
  after failures. Network addresses come from request headers and are
  evidence, not proof.

Open questions for HSGA:

1. Should an account be locked for a while after repeated wrong passwords
   (needs a paid plan or our own sign-in service)?
2. Who besides the Super Admin should get security alerts (for example
   District Officials for their district)?

## Documents

PRD §20. Documents of schools, members, leaders, and camps and events, on
the web portal: a Documents card on each school and member page, a "Photos
and documents" card on each camp or event, and a Documents page (Expiring,
All current, Archived) where leaders' documents are added too. Vendors,
projects and finance records get documents with those modules.

On the mobile app, a member's page has "Open documents" and Profile has
"My documents" (for leaders). Leaders photograph a paper form with the
camera (or choose a photo or PDF), see expiry status, open files and upload
new versions; archiving, editing details and earlier versions stay on the
portal. Photos are compressed on the phone (quality 0.6, no location data)
before upload. The camera and photo permissions are asked only when the
leader chooses that option.

- **Types** (`document_types`): school recognition / affiliation letter,
  HSGA registration form, fire safety certificate; guardian consent form,
  medical fitness certificate, camp permission letter; leader training
  certificate, appointment letter / warrant, police verification; and an
  "other" type for each. Some need an expiry date.
- **Files**: PDF, JPEG, PNG or WebP, up to 10 MB, in the private Storage
  bucket `documents`. Clients have no Storage access of their own: the
  `document-file` Edge Function hands out a signed link (upload: the
  caller's own unfinished upload, under an hour old; download: valid one
  minute) after the database checks permission and, for downloads, records
  the download. `finish_document_upload` checks the stored file's size and
  type against what was declared before the document appears.
- **Versions**: "New version" uploads a renewed file with its own dates;
  every earlier file is kept and can be downloaded from History. Documents
  are archived with a reason, never deleted.
- **Who** (new permissions):
  - documents.read: Super Admin, State Official, District Official, School
    Coordinator, Scout Master, Guide Captain, each for their area.
  - documents.manage (upload, new version, edit details, archive): the same
    except the State Official. School documents need school-level access,
    so unit leaders manage their members' documents but not the school's.
  - documents.sensitive (open restricted documents): Super Admin, District
    Official, School Coordinator. Medical and police-verification documents
    are always restricted, and any document can be marked restricted.
    Others see that a restricted document exists, its type and expiry, but
    not its title or file. A leader can always see and manage their own
    documents.
- **Audit**: uploaded, new version (with the changed dates), details
  edited, downloaded and archived. A restricted document's file name is
  not written to the audit log.
- **Expiry alerts**: every day at 08:00 IST (pg_cron) those who manage a
  document get one summary notification of documents expiring within 30
  days and those that have expired; each document is alerted once when due
  and once when expired.
- **Hosted project**: deploy the `document-file` function and set its
  `ALLOWED_ORIGINS` to the portal's address. pg_cron is available on the
  free plan; the migration enables it and schedules the job.
- The Storage free plan holds 1 GB: about 2,000 files of 500 KB. Encourage
  scans as PDF or compressed photos.

Open questions for HSGA:

1. Which document types do schools, members and leaders actually keep?
   (The list above is a starting point; it can be changed.)
2. Who may open restricted documents? Today: Super Admin, District
   Officials and School Coordinators, not unit leaders or State Officials.

## Search and member history

PRD §32.

- **Search** (`global_search`): the box at the top of every portal page
  ("/" jumps to it) finds members (name or Member ID), schools (name, HSGA
  UID, UDISE code or code), units, leaders and certificate numbers, five of
  each at most. Each result is checked on the server against the caller's
  access to that record, so a unit leader finds only their unit, a district
  official only their district, and the Secretary and Treasurer (no member
  access) only schools. Leaders link to Users & roles for those who manage
  users, otherwise to the leader's school; district-level leaders are left
  out for those who cannot manage users, as there is no page to open.
- **Mobile**: the Students tab already searches the leader's own roster by
  name and Member ID.
- **Member history** (`member_history`): a History card on the member page
  (web and mobile), newest first: joined (in the unit the member started
  in), transfers, marked inactive / active, training approved per level, badges, certificates issued or
  revoked, and documents added (type only, never a restricted title). Each
  part appears only with the permission its own page needs. Camps and
  events were added later (see "Camps and events"); projects and finance
  status join it with those modules.
- **Speed**: with 1,500 extra members a broad search takes about 45 ms and
  an exact Member ID about 5 ms, without extra indexes on names.

## Dashboards

PRD §36. `dashboard_metrics(p_unit_id)` returns every dashboard number for
the caller's own area in one call; with a unit, only that unit plus the
leader's own documents. Every row is checked against the
caller's assignments; a group the caller has no permission for comes back
empty (null), not 0.

- Members: active members, Scouts and Guides (by the unit's section).
- Leaders: how many should check in, how many are at school today, how many
  have not checked in for 7 days, and leader-days to look at this month.
  Empty for one unit, and for leaders, who see only their own.
- Training: requirements and badges waiting for review, and requirements
  sent back for rework.
- Documents: expiring within 30 days, and expired.

The web dashboard groups these under Organisation, Members and leaders,
and Needs attention; each number opens the page behind it. The mobile home
shows a leader their check-in for today, their unit (active members, their
days at school this month) and a "Needs your attention" list. Mobile
notifications now read the same notifications as the portal (no sample
notices). At full size the call takes about 0.04 s.

## Finance

PRD §15, as HSGA described it on 24 Dec 2026 (migration `20261225090000`).
Money is tracked **per school**: no fees or balances for students. No
vendors, no stock, no online payment inside the system.

**Bills** (`school_bills`, `school_bill_lines`), called slips on screen:

1. The Super Admin or Secretary sets the fees (`fee_rates`): registration,
   renewal, exam, camp, Scout uniform, Guide uniform, scarf and badge (the only
   one that may be ₹0: included with the others). A slip keeps the price it was
   sent with.
2. The School Coordinator asks for uniforms with sizes (`request_uniforms`).
   The Super Admin or Secretary approves with the cost or rejects with a
   reason (`decide_uniform_request`). Other fees are sent without a request,
   to one or many schools at once, one slip each (`bill_schools`).
3. The slip (the invoice, `/fees/<id>/slip`) gets its number then (`HSGA/TS/2026-27/INV/0001`, counting up per
   financial year without gaps; before 26 Dec 2026 `INV-2026-27-0001`) and shows HSGA's bank details
   (`finance_payee`, changed only by the Super Admin; every change alerts the
   finance office).
4. The school pays the **full amount in one payment** and enters it
   (`enter_school_payment`): for UPI or bank, the reference number and the
   receiver; for cash or cheque, who collects it and when, before handing it
   over. A receiver that is not HSGA's account, or a reference number already
   on another slip, is marked for the office.
5. The office marks it completed when the money has arrived, or sends it back
   with a reason (`decide_school_payment`). Completed makes the **receipt**.
6. For uniforms, the office marks them sent and the school received
   (`mark_uniforms`).

Status: `requested` → `unpaid` or `rejected`; `unpaid` → `payment_sent` →
`completed` (or back to `unpaid`); `requested` or `unpaid` → `cancelled`.

**Receipts** (`payment_receipts`, migration `20261226090000`) follow the
sample HSGA sent on 26 Dec 2026: one for each confirmed payment, numbered
`HSGA/TS/2026-27/RCPT/0001` without gaps. A receipt keeps the school's and
HSGA's details as they were that day and is never changed or deleted. When a
payment is undone its receipt no longer counts (the number stays with the
undone payment) and the next payment gets a new one. HSGA's address, phone,
email and website come from Finance, Fees and bank details. Not on it yet:
seal, signature and a QR code (questions 65 and 66).

**Expenses**: entered by the office (`add_expense`), counted only after a
Super Admin approves them, never the person who entered them
(`decide_expense`).

**The ledger** (`finance_ledger`) holds money in (+) and out (−) in whole
paise. A trigger refuses any change or deletion, also for the server's own
functions; what a payment or expense said cannot be changed either. A mistake
(for example a cheque that bounced) is undone by the Super Admin with a
reason, which adds an opposite line. Received, spent and balance come from
the ledger; "still to come" is the unpaid slips (`finance_overview`).

| Permission | Roles |
| --- | --- |
| `finance.read` (every school's slips, totals, expenses) | Super Admin, Secretary, Treasurer |
| `finance.fees` (fees, approve requests, send fees, cancel a slip) | Super Admin, Secretary |
| `finance.record` (mark completed, mark sent, enter expenses) | Super Admin, Secretary, Treasurer |
| `finance.admin` (approve expenses, undo, bank details) | Super Admin |
| `finance.school` (own school's slips, requests and payments) | School Coordinator, Super Admin |

All tables are closed; everything goes through the functions. Every step is
in the audit log, without account numbers. Alerts use the notification kind
`finance`; a phone push never shows the amount.

Portal: Finance (`/finance`) for the office, Fees & uniforms (`/fees`) for
schools, the printable invoice (`/fees/<id>/slip`) and the printable receipt
(`/fees/<id>/receipt`). The invoice follows the design HSGA sent on
26 Dec 2026; its fixed heading is in `apps/web/src/lib/letterhead.ts`. The
state office's address, phone and email come from Finance, Fees and bank
details, and from that file until they are saved there.

## Two-step sign-in and session timeouts

PRD §28. Two-step sign-in is a 6-digit code from an authenticator app
(TOTP, Supabase Auth MFA, free plan, no SMS). It is off by default.

- `two_step_required_roles` (organisation, role): roles whose holders must
  use it. Changed by organisation-level administrators with
  `set_two_step_required`; turning it on for your own role needs your own
  code first, so nobody locks themselves out mid-session.
- `private.is_active_user()`, behind every permission check and row
  policy, is now false for a user who must use a code (their role needs it,
  or they set one up) until this session has entered it (JWT `aal2`). With
  only the password they can read nothing, not even their own profile.
- `my_sign_in_requirements()` works before the code: it tells the apps to
  ask for the code, or to set one up, and gives the idle timeouts.
- Wrong codes go to `private.two_step_failures` and the audit log; five in
  15 minutes alert the owner and their administrators (the password was
  right, so it may be known).
- Lost phone: the `reset-two-step` Edge Function removes a user's codes for
  an administrator who manages users over one of their roles
  (`can_reset_two_step`), then `record_two_step_reset` audits it and tells
  the user.
- `session_settings` (organisation): web portal idle minutes (5 to 480,
  default 30) and mobile "not opened for" minutes (15 to 43,200, default 7
  days). The apps sign out after that time; ending idle sessions on the
  server is a paid Supabase feature. "Sign out everywhere" revokes all
  refresh tokens.


## Camps and events

PRD §18, with §11 (camp attendance location), §22 ("camp/event
approaching"), §27 (approval) and §30 (mobile camp attendance). Planning,
approval, staff, programme and the final report are on the web portal;
leaders register members and staff take the camp roll in the mobile app
(registration is also on the portal).

- `events`: code `EVT-YYYY-NNNN`, kind (camp, rally, jamboree, hike,
  training camp, competition, service, other), level (state, district or
  school, with its district or school), open to Scouts, Guides or both,
  venue and optional site latitude/longitude with a camp-roll radius
  (25 to 5,000 m, default 300), dates (at most 31 days), optional times,
  registration close date and places, what to bring, medical and emergency
  contacts at the event, camp head, and the final report.
- Status: draft → submitted → approved, or returned (`rejected`) for
  changes and submitted again; approved → completed (final report); any
  open event can be cancelled with a reason. Only drafts and returned
  events can be edited.
- Approval comes from the level above and never from the creator
  (`private.can_approve_event`): a school's events from `events.approve` over
  its district (or the state); district and state events from
  organisation-level approvers. Approvers are notified on submission; the
  planner and camp head on the decision.
- Who sees what (`private.can_see_event`): planners (`events.manage` over the
  event's area), the head and staff see everything, drafts included;
  approvers see what waits for them; everyone with `events.read` in the
  area sees approved, cancelled and completed events. Participant lists:
  those running the event see all; others only members they can see.
- `event_staff` (event, user, duty) and `event_schedule_items` (day within
  the event, times, title, details). Staff must hold a role inside the
  event's area or above it.
- `event_registrations` (event, member, unit, registered/withdrawn): a
  leader with `events.register` over the member's unit registers active
  members whose unit is inside the event's area and section, while it is
  approved and before registration closes; places are checked on the server.
- `event_roll_calls` and `event_attendance`: the head, staff or a planner
  takes a daily roll (present/absent) of registered members, for a day of
  the event up to today. The location is checked once against the event
  site, like a leader's check-in, and follows the same warn/block policy; a roll
  outside the radius, without a location, or with a simulated location is
  flagged. One mark per member per day; changes go through
  `correct_event_attendance` with a reason, audited.
- **Camp roll without signal** (migration `20261221090000`): the mobile app
  saves every roll on the phone first, with an id it makes (`client_id`)
  and the time it was taken (`taken_at`), then sends it through
  `sync_event_roll`, at once or when the signal returns (while the app is
  open: on opening, on coming back to the front, every 30 seconds).
  - Sent again (the answer was lost), the same id returns the first answer
    and nothing is saved twice. Only the leader who sent it can replay it.
  - The first roll to arrive wins: marks for members already marked that
    day, or withdrawn meanwhile, are skipped and reported back to the phone
    with the saved mark, so staff can correct them.
  - The same checks apply on arrival (who may take the roll, the event's
    status, the day, the location read at the site, the warn/block rule);
    a refused roll stays on the phone with the reason until removed.
  - `submit_event_attendance` (unchanged behaviour) and `sync_event_roll`
    share `private.take_event_roll`.
  - `event_detail.days[].sent_later` counts rolls that arrived more than
    30 minutes after they were taken; the portal shows it.
  - On the phone (app storage): the account as last loaded with signal, so
    the app opens without signal; the camps the user runs in the coming week
    with their member lists, saved when the camp list or the camp is opened
    with signal; and the unsent rolls. The account and camps are removed on
    sign-out (unsent rolls stay and go when the same account signs in again)
    and camps 3 days after they end; sent rolls keep only their counts and
    skipped names, for 3 days.
- `private.send_event_reminders()` runs daily (pg_cron `event-reminders`,
  08:15 IST) and tells the head, staff and the leaders of registered units
  three days before an approved event starts, once.
- Roles: Super Admin all; State Official read, plan, approve; Secretary and
  Treasurer read; District Official read, plan, approve, register; School
  Coordinator read, plan, register; Scout Master and Guide Captain read,
  register. Members: none yet.
- **Photos and documents** (migration `20261220180000`): `documents` has an
  `event` owner (`event_id`), with three types: Photo, Venue or permission
  letter, Other event document. They use the same audited upload, new
  version, archive and download flow as other documents, on the portal and
  in the mobile app (camera, photo or PDF).
  - See: anyone who can see the event and holds `documents.read`.
  - Add, replace, edit, archive: those who run the event (head, staff, or
    `events.manage` over its area) and hold `documents.manage`.
  - Restricted ones: `documents.sensitive` over the event's area, or event
    staff holding `documents.sensitive`.
  - They take no expiry date (a table check enforces it), so expiry alerts
    and the dashboard's document counts are unchanged.
  - `event_detail` returns `can.see_documents` and `can.add_documents`.
- **Member history**: one line per camp or event the member is registered
  for (approved, completed or cancelled; withdrawn registrations are left
  out), with the event code and days present out of days marked. Needs
  `events.read` over the member, or being the member.

## Phone push notifications

Every row inserted into `notifications` is also pushed to the recipient's
phones (migration `20261221120000_push_notifications.sql`).

- `push_devices`: one row per phone (`token` is the Expo push address,
  `user_id`, `platform`, `last_seen_at`). No direct access; the app calls
  `register_push_device(token, platform)` after sign-in and on each launch,
  and `unregister_push_device(token)` on sign-out. A phone that changes
  hands moves to the user now signed in; a user keeps at most 10 phones.
- Sending: a statement trigger on `notifications` posts the pushes to the
  Expo push service with `pg_net` (up to 100 per request), only to users who
  are not blocked or deleted. Nothing leaves until the transaction commits.
- What a push shows: `private.push_text(kind, title, body)`. Camp, event and
  document notifications show their own title and text; security and
  attendance alerts (and any new kind) show a general line only. Tapping a
  push opens the notification in the app (`data.notificationId`).
- Cleanup: `private.clean_push_devices()` runs every 15 minutes
  (`push-device-cleanup`): drops phones the push service reports as
  `DeviceNotRegistered`, forgets answered sends, and drops phones not seen
  for 60 days.
- Android delivery uses Firebase Cloud Messaging through Expo: the build
  needs `google-services.json` (git-ignored; EAS uses the
  `GOOGLE_SERVICES_JSON` file variable) and the Firebase server key uploaded
  to Expo. No key is stored in the database or the app.

## Forgotten passwords

- **Staff** (real email addresses): "Forgot password?" on the portal's sign
  in page, or in the phone app's Email tab (it opens the portal page in the
  phone's browser). Supabase emails a one-time link (valid one hour) to
  `/reset-password` on the portal. Accounts with two-step sign-in enter a
  code first. Saving the new password records `auth.password_changed` and
  signs the account out on every device. The answer to the request never
  says whether the account exists.
- **Members** (switched off with student sign-in; Member ID, no real
  email): a leader with `members.manage`
  over the member presses "Reset password" on the member's page. The
  `create-member-login` function (`action: 'reset'`) checks the leader with
  their own token, then `prepare_member_password_reset` (service role only)
  marks the account "must choose a new password", ends its sessions and
  audits `member_login.password_reset`; the function sets a new temporary
  password, shown once.

## Performance at full size

`supabase/scripts/seed-scale-test-data.sh` loads a fictional full-size year
locally (33 districts, 60 schools, 125 units, 1,504 members, 152 staff,
28,800 leader check-ins, 12,000 camp roll marks, 3,000 badges, 3,180
documents, 53,000 audit entries; about 60 MB). Use it to check any new list
or report before merging.

Rules that keep pages fast:

- Permission helpers are PL/pgSQL, not SQL: nested SQL functions are
  re-planned on every call.
- Read policies on big tables test membership in a list computed once per
  query (`private.units_with_permission(code)`,
  `private.members_visible(code)`, `private.schools_with_permission(code)`),
  never a per-row function call. Composite foreign keys tie a row's
  organisation, district and school to its unit, so the list gives exactly
  the per-row answer.
- Aggregate first, then group.
- Build display labels only for the rows returned (audit log).

