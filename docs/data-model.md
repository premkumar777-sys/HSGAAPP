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
| `secretary` | Secretary | organisation | hierarchy read, `finance.read` |
| `treasurer` | Treasurer | organisation | hierarchy read, `finance.read` |
| `district_official` | District Officials | district | hierarchy read |
| `school_coordinator` | Principal / School Coordinator | school | hierarchy read |
| `scout_master` | Scout Master | unit | hierarchy read |
| `guide_captain` | Guide Captain | unit | hierarchy read |
| `member` | Scouts / Guides | unit | none yet |

"Hierarchy read" is `organisations.read`, `districts.read`, `schools.read` and
`units.read`. `users.manage` and `audit.read` belong to Super Admin only.
Finance write permissions are deliberately not defined until HSGA confirms fee
rules and approval chains (PRD §15). The foundation codes were renamed in place
(`organisation_admin` → `super_admin`, `district_admin` → `district_official`,
`unit_leader` → `scout_master`), keeping their ids. A permission added later is
not granted to Super Admin automatically; each new permission's role mapping is
an explicit, reviewed migration.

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
