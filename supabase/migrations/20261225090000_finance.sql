-- Finance (PRD §15), as HSGA described it on 24 Dec 2026:
--
-- * Money is tracked per school. There are no fees or balances for students.
-- * The Super Admin or Secretary sets every fee: registration, renewal, exam,
--   camp, and the price of a uniform.
-- * A school asks for uniforms. HSGA approves with the cost, or rejects with a
--   reason. Other fees are billed by HSGA without a request.
-- * The school pays the full amount in one payment, outside this system: by UPI
--   or bank transfer (it enters the reference number and the receiver), or by
--   cash or cheque (before handing it over it enters who collects it, how much
--   and when).
-- * An HSGA official marks the bill completed once the money has reached HSGA.
-- * After that the uniforms are marked sent, and the school marks them received.
-- * Expenses are entered by the HSGA office and count only after the Super
--   Admin approves them.
-- * No vendors and no stock.
--
-- Bill status: requested → unpaid (approved) or rejected;
--   unpaid → payment_sent → completed, or back to unpaid if it did not arrive;
--   requested or unpaid → cancelled.
--
-- Money is whole paise. finance_ledger is the record of money in and out: it is
-- only ever added to, and a mistake is undone by an opposite line. Tables are
-- read and written only through the functions below.

-- ---------------------------------------------------------------------------
-- 1. Permissions (finance.read exists since the PRD roles)
-- ---------------------------------------------------------------------------

insert into public.permissions (code, description) values
    ('finance.fees', 'Set the fees, approve uniform requests and bill schools'),
    ('finance.record', 'Confirm money received, mark uniforms sent and enter expenses'),
    ('finance.admin', 'Approve expenses, undo a confirmed payment and change HSGA''s bank details'),
    ('finance.school', 'See your school''s bills, ask for uniforms and enter how they were paid');

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
    ('super_admin', 'finance.fees'), ('super_admin', 'finance.record'), ('super_admin', 'finance.admin'),
    ('super_admin', 'finance.school'),
    ('secretary', 'finance.fees'), ('secretary', 'finance.record'),
    ('treasurer', 'finance.record'),
    ('school_coordinator', 'finance.school')
) as grant_row (role_code, permission_code)
join public.roles as r on r.code = grant_row.role_code
join public.permissions as p on p.code = grant_row.permission_code;

-- ---------------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------------

create table public.fee_rates (
    organisation_id uuid not null references public.organisations (id),
    fee_type text not null,
    amount_paise bigint not null,
    updated_by uuid references auth.users (id),
    updated_at timestamptz not null default now(),
    primary key (organisation_id, fee_type),
    constraint fee_rates_type_valid
        check (fee_type in ('registration', 'renewal', 'exam', 'camp', 'uniform_scouts', 'uniform_guides')),
    -- Up to one crore rupees.
    constraint fee_rates_amount_valid check (amount_paise between 0 and 1000000000)
);

-- Where schools send the money; printed on every slip.
create table public.finance_payee (
    organisation_id uuid primary key references public.organisations (id),
    payee_name text not null,
    bank_name text,
    account_number text,
    ifsc text,
    upi_id text,
    address text,
    updated_by uuid references auth.users (id),
    updated_at timestamptz not null default now(),
    constraint finance_payee_name_length check (char_length(payee_name) between 2 and 120),
    constraint finance_payee_account_format check (account_number ~ '^[0-9]{6,18}$'),
    constraint finance_payee_ifsc_format check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
    constraint finance_payee_upi_format check (upi_id ~ '^[A-Za-z0-9._-]{2,}@[A-Za-z0-9.-]{2,}$'),
    constraint finance_payee_account_pair check ((account_number is null) = (ifsc is null)),
    constraint finance_payee_some check (account_number is not null or upi_id is not null),
    constraint finance_payee_lengths check (
        coalesce(char_length(bank_name), 0) <= 120 and coalesce(char_length(address), 0) <= 300)
);

create table private.finance_counters (
    organisation_id uuid not null references public.organisations (id),
    series text not null,
    fin_year text not null,
    last_number integer not null,
    primary key (organisation_id, series, fin_year)
);

create table public.school_bills (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id),
    district_id uuid not null references public.districts (id),
    school_id uuid not null references public.schools (id),
    kind text not null,
    status text not null,
    bill_number text,
    total_paise bigint,
    note text,
    created_by uuid references auth.users (id),
    created_by_name text not null,
    created_at timestamptz not null default now(),
    decided_by uuid references auth.users (id),
    decided_by_name text,
    decided_at timestamptz,
    decision_note text,
    issued_at timestamptz,
    completed_at timestamptz,
    cancelled_by_name text,
    cancelled_at timestamptz,
    cancel_reason text,
    sent_at timestamptz,
    sent_by_name text,
    sent_note text,
    received_at timestamptz,
    received_by_name text,
    received_note text,
    unique (organisation_id, bill_number),
    constraint school_bills_kind_valid check (kind in ('uniform', 'fees')),
    constraint school_bills_status_valid
        check (status in ('requested', 'rejected', 'unpaid', 'payment_sent', 'completed', 'cancelled')),
    -- Number, total and issue date come together, when HSGA approves or bills.
    constraint school_bills_issued_together
        check ((bill_number is null) = (issued_at is null) and (total_paise is null) = (issued_at is null)),
    constraint school_bills_issued_when_payable
        check (status not in ('unpaid', 'payment_sent', 'completed') or issued_at is not null),
    constraint school_bills_total_valid check (total_paise > 0),
    constraint school_bills_completed_at check ((status = 'completed') = (completed_at is not null)),
    constraint school_bills_text_lengths check (
        coalesce(char_length(note), 0) <= 500 and coalesce(char_length(decision_note), 0) <= 500
        and coalesce(char_length(cancel_reason), 0) <= 500 and coalesce(char_length(sent_note), 0) <= 500
        and coalesce(char_length(received_note), 0) <= 500)
);
create index school_bills_school on public.school_bills (school_id, created_at desc);
create index school_bills_open on public.school_bills (organisation_id, status);

create table public.school_bill_lines (
    id uuid primary key default gen_random_uuid(),
    bill_id uuid not null references public.school_bills (id),
    position integer not null,
    fee_type text not null,
    description text,
    size text,
    quantity integer not null,
    -- Empty while a uniform request waits for its price.
    unit_paise bigint,
    amount_paise bigint generated always as (quantity * unit_paise) stored,
    unique (bill_id, position),
    constraint school_bill_lines_type_valid
        check (fee_type in ('registration', 'renewal', 'exam', 'camp', 'uniform_scouts', 'uniform_guides')),
    constraint school_bill_lines_quantity_valid check (quantity between 1 and 10000),
    constraint school_bill_lines_unit_valid check (unit_paise between 0 and 1000000000),
    constraint school_bill_lines_text check (
        coalesce(char_length(description), 0) <= 150 and coalesce(char_length(size), 0) <= 20)
);

-- How a school says it paid. One at a time per bill, always the full amount.
create table public.school_payments (
    id uuid primary key default gen_random_uuid(),
    bill_id uuid not null references public.school_bills (id),
    method text not null,
    amount_paise bigint not null,
    -- UPI or bank transfer
    reference_number text,
    receiver_name text,
    receiver_account text,
    receiver_ifsc text,
    paid_on date,
    -- HSGA's details as they were on the slip, and whether the receiver is HSGA.
    payee jsonb,
    receiver_matches boolean,
    -- Cash or cheque
    collector_name text,
    handover_at timestamptz,
    cheque_number text,
    cheque_bank text,
    declared_by uuid references auth.users (id),
    declared_by_name text not null,
    declared_at timestamptz not null default now(),
    status text not null default 'waiting',
    decided_by uuid references auth.users (id),
    decided_by_name text,
    decided_at timestamptz,
    decision_note text,
    reversed_by_name text,
    reversed_at timestamptz,
    reversal_reason text,
    constraint school_payments_method_valid check (method in ('upi', 'bank', 'cash', 'cheque')),
    constraint school_payments_amount_valid check (amount_paise > 0),
    constraint school_payments_status_valid check (status in ('waiting', 'confirmed', 'returned', 'reversed')),
    constraint school_payments_online_details check (
        method not in ('upi', 'bank')
        or (reference_number is not null and receiver_name is not null and receiver_account is not null
            and paid_on is not null and collector_name is null)),
    constraint school_payments_cash_details check (
        method not in ('cash', 'cheque')
        or (collector_name is not null and handover_at is not null and reference_number is null)),
    constraint school_payments_cheque_number check ((method = 'cheque') = (cheque_number is not null)),
    constraint school_payments_text check (
        coalesce(char_length(reference_number), 4) between 4 and 40
        and coalesce(char_length(receiver_name), 2) between 2 and 120
        and coalesce(char_length(receiver_account), 4) between 4 and 80
        and coalesce(char_length(receiver_ifsc), 0) <= 20
        and coalesce(char_length(collector_name), 2) between 2 and 120
        and coalesce(char_length(cheque_number), 4) between 4 and 20
        and coalesce(char_length(cheque_bank), 0) <= 120
        and coalesce(char_length(decision_note), 0) <= 500
        and coalesce(char_length(reversal_reason), 0) <= 500)
);
create unique index school_payments_one_live on public.school_payments (bill_id)
    where status in ('waiting', 'confirmed');
create index school_payments_reference on public.school_payments (lower(reference_number));

create table public.expenses (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id),
    expense_number text not null,
    category text not null,
    description text not null,
    paid_to text not null,
    amount_paise bigint not null,
    spent_on date not null,
    bill_reference text,
    status text not null default 'submitted',
    created_by uuid references auth.users (id),
    created_by_name text not null,
    created_at timestamptz not null default now(),
    decided_by uuid references auth.users (id),
    decided_by_name text,
    decided_at timestamptz,
    decision_note text,
    reversed_by_name text,
    reversed_at timestamptz,
    reversal_reason text,
    unique (organisation_id, expense_number),
    constraint expenses_category_valid
        check (category in ('camp', 'training', 'uniforms', 'travel', 'printing', 'office', 'other')),
    constraint expenses_amount_valid check (amount_paise between 1 and 1000000000),
    constraint expenses_status_valid check (status in ('submitted', 'approved', 'rejected', 'reversed')),
    constraint expenses_text check (
        char_length(description) between 3 and 300 and char_length(paid_to) between 2 and 120
        and coalesce(char_length(bill_reference), 0) <= 60 and coalesce(char_length(decision_note), 0) <= 500
        and coalesce(char_length(reversal_reason), 0) <= 500)
);
create index expenses_list on public.expenses (organisation_id, created_at desc);

-- Money in (+) and out (−).
create table public.finance_ledger (
    id uuid primary key default gen_random_uuid(),
    organisation_id uuid not null references public.organisations (id),
    entry_date date not null default private.today_ist(),
    entry_type text not null,
    amount_paise bigint not null,
    payment_id uuid references public.school_payments (id),
    expense_id uuid references public.expenses (id),
    created_by uuid references auth.users (id),
    created_by_name text not null,
    created_at timestamptz not null default now(),
    constraint finance_ledger_entry_valid check (
        (entry_type = 'payment' and payment_id is not null and expense_id is null and amount_paise > 0)
        or (entry_type = 'payment_reversal' and payment_id is not null and expense_id is null and amount_paise < 0)
        or (entry_type = 'expense' and expense_id is not null and payment_id is null and amount_paise < 0)
        or (entry_type = 'expense_reversal' and expense_id is not null and payment_id is null and amount_paise > 0))
);
create unique index finance_ledger_once_per_payment on public.finance_ledger (payment_id, entry_type);
create unique index finance_ledger_once_per_expense on public.finance_ledger (expense_id, entry_type);
create index finance_ledger_dates on public.finance_ledger (organisation_id, entry_date);

alter table public.fee_rates enable row level security;
alter table public.finance_payee enable row level security;
alter table public.school_bills enable row level security;
alter table public.school_bill_lines enable row level security;
alter table public.school_payments enable row level security;
alter table public.expenses enable row level security;
alter table public.finance_ledger enable row level security;
alter table private.finance_counters enable row level security;
revoke all on public.fee_rates, public.finance_payee, public.school_bills, public.school_bill_lines,
    public.school_payments, public.expenses, public.finance_ledger, private.finance_counters
    from public, anon, authenticated;

-- What was written down stays written down, even for our own functions.
create function private.refuse_money_change()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    -- A payment or expense gains its decision; what was entered stays.
    v_decision text[] := array['status', 'decided_by', 'decided_by_name', 'decided_at', 'decision_note',
                               'reversed_by_name', 'reversed_at', 'reversal_reason'];
begin
    if tg_op = 'UPDATE' and tg_table_name <> 'finance_ledger'
       and to_jsonb(new) - v_decision = to_jsonb(old) - v_decision then
        return new;
    end if;
    raise exception 'Money records are never changed or deleted. Undo with a reason instead.' using errcode = '42501';
end;
$$;
revoke all on function private.refuse_money_change() from public, anon, authenticated;
create trigger finance_ledger_unchangeable before update or delete on public.finance_ledger
    for each row execute function private.refuse_money_change();
create trigger school_payments_unchangeable before update or delete on public.school_payments
    for each row execute function private.refuse_money_change();
create trigger expenses_unchangeable before update or delete on public.expenses
    for each row execute function private.refuse_money_change();

alter table public.notifications drop constraint notifications_kind_valid;
alter table public.notifications add constraint notifications_kind_valid
    check (kind in ('attendance_exception', 'security_alert', 'document_expiry', 'event', 'finance'));

-- ---------------------------------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------------------------------

create function private.my_name()
returns text language sql stable security definer set search_path = '' as $$
    select coalesce((select p.display_name from public.profiles as p where p.id = auth.uid()), 'User');
$$;

create function private.fee_label(p_type text)
returns text language sql immutable set search_path = '' as $$
    select case p_type when 'registration' then 'Registration fee' when 'renewal' then 'Renewal fee'
                       when 'exam' then 'Exam fee' when 'camp' then 'Camp fee'
                       when 'uniform_scouts' then 'Scout uniform' when 'uniform_guides' then 'Guide uniform' end;
$$;

create function private.rupees(p_paise bigint)
returns text language sql immutable set search_path = '' as $$
    select '₹' || to_char(p_paise / 100, 'FM999999999990')
           || case when p_paise % 100 = 0 then '' else to_char(p_paise % 100, '"."FM00') end;
$$;

/** INV-2026-27-0001: counts up per financial year (April to March), without gaps. */
create function private.next_finance_number(p_organisation_id uuid, p_series text)
returns text language plpgsql security definer set search_path = '' as $$
declare
    v_start integer := extract(year from private.today_ist() - interval '3 months')::integer;
    v_year text := v_start || '-' || right((v_start + 1)::text, 2);
    v_number integer;
begin
    insert into private.finance_counters as c (organisation_id, series, fin_year, last_number)
    values (p_organisation_id, p_series, v_year, 1)
    on conflict (organisation_id, series, fin_year) do update set last_number = c.last_number + 1
    returning c.last_number into v_number;
    return p_series || '-' || v_year || '-' || lpad(v_number::text, greatest(4, length(v_number::text)), '0');
end;
$$;

/** A reason or note: trimmed, and long enough where one is required. */
create function private.finance_reason(p_text text)
returns text language plpgsql immutable set search_path = '' as $$
begin
    if coalesce(char_length(private.clean(p_text)), 0) not between 3 and 500 then
        raise exception 'Give a reason (3 to 500 characters).' using errcode = '22023';
    end if;
    return private.clean(p_text);
end;
$$;

create function private.notify_finance(p_organisation_id uuid, p_users uuid[], p_title text, p_body text,
                                       p_link text, p_entity_type text, p_entity_id uuid)
returns void language sql security definer set search_path = '' as $$
    insert into public.notifications (organisation_id, user_id, kind, title, body, link, entity_type, entity_id)
    select p_organisation_id, u.id, 'finance', left(p_title, 120), left(p_body, 500), p_link, p_entity_type, p_entity_id
    from (select distinct unnest(p_users) as id) as u
    where u.id is distinct from auth.uid();
$$;

/** Everyone in the HSGA office holding the permission. */
create function private.finance_office_users(p_permission text, p_organisation_id uuid)
returns uuid[] language sql stable security definer set search_path = '' as $$
    select coalesce(array_agg(u), '{}')
    from private.users_with_permission_over(p_permission, p_organisation_id, null, null, null) as u;
$$;

/** The school's own people, without the HSGA office. */
create function private.finance_school_users(p_bill public.school_bills)
returns uuid[] language sql stable security definer set search_path = '' as $$
    select coalesce(array_agg(u), '{}')
    from private.users_with_permission_over('finance.school', p_bill.organisation_id, p_bill.district_id,
                                            p_bill.school_id, null) as u
    where not (u = any (private.finance_office_users('finance.read', p_bill.organisation_id)));
$$;

create function private.is_finance_office(p_bill public.school_bills, p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
    select coalesce(private.has_permission_over(p_permission, p_bill.organisation_id, null, null, null), false);
$$;

create function private.is_bill_school(p_bill public.school_bills)
returns boolean language sql stable security definer set search_path = '' as $$
    select coalesce(private.has_permission_over('finance.school', p_bill.organisation_id, p_bill.district_id,
                                                p_bill.school_id, null), false);
$$;

/** The bill, locked, if the caller may see it. */
create function private.lock_bill(p_bill_id uuid)
returns public.school_bills language plpgsql security definer set search_path = '' as $$
declare
    v_bill public.school_bills;
begin
    select * into v_bill from public.school_bills where id = p_bill_id for update;
    if v_bill.id is null
       or not (private.is_finance_office(v_bill, 'finance.read') or private.is_bill_school(v_bill)) then
        raise exception 'Bill not found' using errcode = '42501';
    end if;
    return v_bill;
end;
$$;

create function private.require_finance(p_allowed boolean)
returns void language plpgsql immutable set search_path = '' as $$
begin
    if p_allowed is not true then
        raise exception 'Not allowed' using errcode = '42501';
    end if;
end;
$$;

/** Whole paise between 1 and one crore rupees, or a clear message. */
create function private.paise(p_value text)
returns bigint language plpgsql immutable set search_path = '' as $$
begin
    if p_value is null or p_value !~ '^[0-9]{1,10}$' or p_value::bigint not between 1 and 1000000000 then
        raise exception 'Enter an amount from ₹0.01 to ₹1,00,00,000.' using errcode = '22023';
    end if;
    return p_value::bigint;
end;
$$;

/** Two bank or UPI details compared without spaces or capitals. */
create function private.plain_account(p_value text)
returns text language sql immutable set search_path = '' as $$
    select nullif(lower(regexp_replace(p_value, '\s', '', 'g')), '');
$$;

revoke all on function private.my_name(), private.fee_label(text), private.rupees(bigint),
    private.next_finance_number(uuid, text), private.finance_reason(text),
    private.notify_finance(uuid, uuid[], text, text, text, text, uuid),
    private.finance_office_users(text, uuid), private.finance_school_users(public.school_bills),
    private.is_finance_office(public.school_bills, text), private.is_bill_school(public.school_bills),
    private.lock_bill(uuid), private.require_finance(boolean), private.paise(text), private.plain_account(text)
    from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Fees and HSGA's bank details
-- ---------------------------------------------------------------------------

create function public.finance_setup(p_organisation_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    perform private.require_finance(private.has_permission_over('finance.read', p_organisation_id));
    return jsonb_build_object(
        'rates', (select coalesce(jsonb_object_agg(f.fee_type, f.amount_paise), '{}'::jsonb)
                  from public.fee_rates as f where f.organisation_id = p_organisation_id),
        'payee', (select to_jsonb(y) - 'organisation_id' - 'updated_by'
                  from public.finance_payee as y where y.organisation_id = p_organisation_id));
end;
$$;

-- p_rates: {"registration": 100000, …} in paise; types left out stay as they are.
create function public.set_fee_rates(p_organisation_id uuid, p_rates jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old jsonb;
    v_rate record;
begin
    perform private.require_finance(private.has_permission_over('finance.fees', p_organisation_id));
    if jsonb_typeof(p_rates) is distinct from 'object' then
        raise exception 'Enter the fees.' using errcode = '22023';
    end if;
    select coalesce(jsonb_object_agg(f.fee_type, f.amount_paise), '{}'::jsonb) into v_old
    from public.fee_rates as f where f.organisation_id = p_organisation_id;
    for v_rate in select key, value from jsonb_each_text(p_rates) loop
        if private.fee_label(v_rate.key) is null then
            raise exception 'Unknown fee.' using errcode = '22023';
        end if;
        insert into public.fee_rates (organisation_id, fee_type, amount_paise, updated_by)
        values (p_organisation_id, v_rate.key, private.paise(v_rate.value), auth.uid())
        on conflict (organisation_id, fee_type) do update
            set amount_paise = excluded.amount_paise, updated_by = auth.uid(), updated_at = now();
    end loop;
    perform private.audit(p_organisation_id, 'finance.fees_changed', 'finance', null,
        jsonb_build_object('old', v_old, 'new', v_old || p_rates));
end;
$$;

create function public.set_finance_payee(p_organisation_id uuid, p_payee jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old public.finance_payee;
    v_new public.finance_payee;
begin
    perform private.require_finance(private.has_permission_over('finance.admin', p_organisation_id));
    if private.clean(p_payee ->> 'payee_name') is null then
        raise exception 'Enter the account holder''s name.' using errcode = '22023';
    end if;
    if private.clean(p_payee ->> 'account_number') is null and private.clean(p_payee ->> 'upi_id') is null then
        raise exception 'Enter a bank account or a UPI ID.' using errcode = '22023';
    end if;
    select * into v_old from public.finance_payee where organisation_id = p_organisation_id;
    insert into public.finance_payee as y (organisation_id, payee_name, bank_name, account_number, ifsc, upi_id,
                                           address, updated_by)
    values (p_organisation_id, private.clean(p_payee ->> 'payee_name'), private.clean(p_payee ->> 'bank_name'),
            nullif(regexp_replace(coalesce(p_payee ->> 'account_number', ''), '\s', '', 'g'), ''),
            nullif(upper(regexp_replace(coalesce(p_payee ->> 'ifsc', ''), '\s', '', 'g')), ''),
            private.clean(p_payee ->> 'upi_id'), private.clean(p_payee ->> 'address'), auth.uid())
    on conflict (organisation_id) do update
        set payee_name = excluded.payee_name, bank_name = excluded.bank_name,
            account_number = excluded.account_number, ifsc = excluded.ifsc, upi_id = excluded.upi_id,
            address = excluded.address, updated_by = auth.uid(), updated_at = now()
    returning * into v_new;
    -- Which details changed, not the account numbers themselves.
    perform private.audit(p_organisation_id, 'finance.bank_details_changed', 'finance', null,
        jsonb_build_object('changed', (
            select coalesce(jsonb_agg(n.key order by n.key), '[]'::jsonb)
            from jsonb_each_text(to_jsonb(v_new)) as n
            left join jsonb_each_text(to_jsonb(v_old)) as o on o.key = n.key
            where n.key in ('payee_name', 'bank_name', 'account_number', 'ifsc', 'upi_id', 'address')
              and n.value is distinct from o.value)));
    -- Changing where the money goes is worth a second look.
    perform private.notify_finance(p_organisation_id, private.finance_office_users('finance.read', p_organisation_id),
        'HSGA''s bank details were changed',
        private.my_name() || ' changed the bank or UPI details printed on the slips. If you did not expect this, check them now.',
        '/finance?tab=fees', 'finance', null);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Uniform requests and bills
-- ---------------------------------------------------------------------------

-- p_items: [{"wing": "scouts" | "guides", "size": "M", "quantity": 6}, …]
create function public.request_uniforms(p_school_id uuid, p_items jsonb, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_school public.schools%rowtype;
    v_bill public.school_bills;
    v_count integer;
begin
    select * into v_school from public.schools where id = p_school_id;
    perform private.require_finance(v_school.id is not null and private.has_permission_over(
        'finance.school', v_school.organisation_id, v_school.district_id, v_school.id, null));
    if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 40 then
        raise exception 'Add at least one uniform.' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_items) as i
               where i ->> 'wing' is null or i ->> 'wing' not in ('scouts', 'guides')
                  or private.clean(i ->> 'size') is null or char_length(private.clean(i ->> 'size')) > 20
                  or coalesce(i ->> 'quantity', '') !~ '^[0-9]{1,4}$' or (i ->> 'quantity')::integer < 1) then
        raise exception 'Each line needs Scouts or Guides, a size and a number from 1 to 9999.' using errcode = '22023';
    end if;

    insert into public.school_bills (organisation_id, district_id, school_id, kind, status, note, created_by, created_by_name)
    values (v_school.organisation_id, v_school.district_id, v_school.id, 'uniform', 'requested',
            private.clean(p_note), auth.uid(), private.my_name())
    returning * into v_bill;
    insert into public.school_bill_lines (bill_id, position, fee_type, size, quantity)
    select v_bill.id, i.n, 'uniform_' || (i.item ->> 'wing'), private.clean(i.item ->> 'size'), (i.item ->> 'quantity')::integer
    from jsonb_array_elements(p_items) with ordinality as i (item, n);
    select sum(quantity) into v_count from public.school_bill_lines where bill_id = v_bill.id;

    perform private.audit(v_bill.organisation_id, 'finance.uniforms_requested', 'school_bill', v_bill.id,
        jsonb_build_object('school_id', v_school.id, 'uniforms', v_count));
    perform private.notify_finance(v_bill.organisation_id, private.finance_office_users('finance.fees', v_bill.organisation_id),
        'Uniform request: ' || v_school.name, v_school.name || ' asked for ' || v_count || ' uniforms. Approve it with the cost, or reject it.',
        '/fees/' || v_bill.id, 'school_bill', v_bill.id);
    return v_bill.id;
end;
$$;

-- p_prices: {"<line id>": paise for one uniform, …}, needed to approve.
create function public.decide_uniform_request(p_bill_id uuid, p_approve boolean, p_prices jsonb, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_bill public.school_bills := private.lock_bill(p_bill_id);
begin
    perform private.require_finance(private.is_finance_office(v_bill, 'finance.fees'));
    if v_bill.status <> 'requested' then
        raise exception 'This request has already been answered.' using errcode = '22023';
    end if;
    if p_approve is not true then
        update public.school_bills
        set status = 'rejected', decision_note = private.finance_reason(p_note),
            decided_by = auth.uid(), decided_by_name = private.my_name(), decided_at = now()
        where id = v_bill.id;
        perform private.audit(v_bill.organisation_id, 'finance.request_rejected', 'school_bill', v_bill.id,
            jsonb_build_object('reason', private.clean(p_note)));
        perform private.notify_finance(v_bill.organisation_id, private.finance_school_users(v_bill),
            'Uniform request rejected', 'Reason: ' || private.clean(p_note), '/fees/' || v_bill.id, 'school_bill', v_bill.id);
        return;
    end if;

    if exists (select 1 from public.school_bill_lines as l
               where l.bill_id = v_bill.id and (p_prices ->> l.id::text) is null) then
        raise exception 'Enter the price of each uniform.' using errcode = '22023';
    end if;
    update public.school_bill_lines as l
    set unit_paise = private.paise(p_prices ->> l.id::text)
    where l.bill_id = v_bill.id;
    update public.school_bills
    set status = 'unpaid', decision_note = private.clean(p_note),
        decided_by = auth.uid(), decided_by_name = private.my_name(), decided_at = now(), issued_at = now(),
        bill_number = private.next_finance_number(v_bill.organisation_id, 'INV'),
        total_paise = (select sum(l.amount_paise) from public.school_bill_lines as l where l.bill_id = v_bill.id)
    where id = v_bill.id
    returning * into v_bill;
    perform private.audit(v_bill.organisation_id, 'finance.request_approved', 'school_bill', v_bill.id,
        jsonb_build_object('total_paise', v_bill.total_paise));
    perform private.notify_finance(v_bill.organisation_id, private.finance_school_users(v_bill),
        'Uniform request approved: ' || private.rupees(v_bill.total_paise),
        'Slip ' || v_bill.bill_number || ' for ' || private.rupees(v_bill.total_paise)
            || ' is ready. Pay the full amount, then enter how you paid.',
        '/fees/' || v_bill.id, 'school_bill', v_bill.id);
end;
$$;

-- The same fees for one or more schools: one bill each.
-- p_lines: [{"fee_type", "description", "quantity", "unit_paise"}, …]. Returns how many bills.
create function public.bill_schools(p_school_ids uuid[], p_lines jsonb, p_note text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_school public.schools%rowtype;
    v_bill public.school_bills;
    v_total bigint;
    v_count integer := 0;
begin
    if coalesce(cardinality(p_school_ids), 0) not between 1 and 500 then
        raise exception 'Choose at least one school.' using errcode = '22023';
    end if;
    if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 20 then
        raise exception 'Add at least one fee.' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_lines) as i
               where private.fee_label(i ->> 'fee_type') is null
                  or coalesce(i ->> 'quantity', '') !~ '^[0-9]{1,4}$' or (i ->> 'quantity')::integer < 1) then
        raise exception 'Each fee needs a type and a number from 1 to 9999.' using errcode = '22023';
    end if;
    select sum((i ->> 'quantity')::bigint * private.paise(i ->> 'unit_paise')) into v_total
    from jsonb_array_elements(p_lines) as i;

    for v_school in
        select s.* from public.schools as s where s.id = any (p_school_ids) order by s.name
    loop
        perform private.require_finance(private.has_permission_over('finance.fees', v_school.organisation_id));
        insert into public.school_bills (organisation_id, district_id, school_id, kind, status, bill_number, total_paise,
                                         note, created_by, created_by_name, issued_at)
        values (v_school.organisation_id, v_school.district_id, v_school.id, 'fees', 'unpaid',
                private.next_finance_number(v_school.organisation_id, 'INV'), v_total,
                private.clean(p_note), auth.uid(), private.my_name(), now())
        returning * into v_bill;
        insert into public.school_bill_lines (bill_id, position, fee_type, description, quantity, unit_paise)
        select v_bill.id, i.n, i.item ->> 'fee_type', private.clean(i.item ->> 'description'),
               (i.item ->> 'quantity')::integer, private.paise(i.item ->> 'unit_paise')
        from jsonb_array_elements(p_lines) with ordinality as i (item, n);
        perform private.audit(v_bill.organisation_id, 'finance.school_billed', 'school_bill', v_bill.id,
            jsonb_build_object('school_id', v_school.id, 'total_paise', v_total));
        perform private.notify_finance(v_bill.organisation_id, private.finance_school_users(v_bill),
            'New fees to pay: ' || private.rupees(v_total),
            'Slip ' || v_bill.bill_number || ' for ' || private.rupees(v_total)
                || ' is ready. Pay the full amount, then enter how you paid.',
            '/fees/' || v_bill.id, 'school_bill', v_bill.id);
        v_count := v_count + 1;
    end loop;
    if v_count <> (select count(distinct x) from unnest(p_school_ids) as x) then
        raise exception 'A school was not found.' using errcode = '22023';
    end if;
    return v_count;
end;
$$;

-- A school takes back a request that has not been answered; HSGA cancels a bill
-- that nobody has paid.
create function public.cancel_school_bill(p_bill_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_bill public.school_bills := private.lock_bill(p_bill_id);
    v_reason text := private.finance_reason(p_reason);
begin
    perform private.require_finance(
        (v_bill.status = 'requested' and private.is_bill_school(v_bill))
        or (v_bill.status = 'unpaid' and private.is_finance_office(v_bill, 'finance.fees')));
    update public.school_bills
    set status = 'cancelled', cancel_reason = v_reason, cancelled_at = now(), cancelled_by_name = private.my_name()
    where id = v_bill.id;
    perform private.audit(v_bill.organisation_id, 'finance.bill_cancelled', 'school_bill', v_bill.id,
        jsonb_build_object('reason', v_reason));
    if v_bill.status = 'unpaid' then
        perform private.notify_finance(v_bill.organisation_id, private.finance_school_users(v_bill),
            'Slip ' || v_bill.bill_number || ' cancelled', 'Do not pay it. Reason: ' || v_reason,
            '/fees/' || v_bill.id, 'school_bill', v_bill.id);
    end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Payments
-- ---------------------------------------------------------------------------

-- p_payment: {"method", "amount_paise", and
--   for upi and bank: "reference_number", "receiver_name", "receiver_account", "receiver_ifsc", "paid_on";
--   for cash and cheque: "collector_name", "handover_at", "cheque_number", "cheque_bank"}
-- The HSGA office can enter it for a school that pays at the office.
create function public.enter_school_payment(p_bill_id uuid, p_payment jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_bill public.school_bills := private.lock_bill(p_bill_id);
    v_method text := p_payment ->> 'method';
    v_online boolean := coalesce(p_payment ->> 'method', '') in ('upi', 'bank');
    v_payee public.finance_payee;
    v_account text := private.plain_account(p_payment ->> 'receiver_account');
    v_paid_on date;
    v_handover timestamptz;
    v_matches boolean;
    v_id uuid;
    v_school text := (select s.name from public.schools as s where s.id = v_bill.school_id);
begin
    perform private.require_finance(private.is_bill_school(v_bill) or private.is_finance_office(v_bill, 'finance.record'));
    if v_bill.status <> 'unpaid' then
        raise exception 'This slip is not waiting for a payment.' using errcode = '22023';
    end if;
    if v_method is null or v_method not in ('upi', 'bank', 'cash', 'cheque') then
        raise exception 'Choose how it was paid.' using errcode = '22023';
    end if;
    if private.paise(p_payment ->> 'amount_paise') <> v_bill.total_paise then
        raise exception 'Pay the full amount in one payment: %.', private.rupees(v_bill.total_paise) using errcode = '22023';
    end if;

    if v_online then
        if coalesce(char_length(private.clean(p_payment ->> 'reference_number')), 0) not between 4 and 40 then
            raise exception 'Enter the payment reference number.' using errcode = '22023';
        end if;
        if private.clean(p_payment ->> 'receiver_name') is null or coalesce(char_length(v_account), 0) < 4 then
            raise exception 'Enter the receiver''s name and their UPI ID or account number.' using errcode = '22023';
        end if;
        v_paid_on := (p_payment ->> 'paid_on')::date;
        if v_paid_on is null or v_paid_on > private.today_ist() or v_paid_on < private.today_ist() - 366 then
            raise exception 'Enter the date it was paid; it cannot be in the future.' using errcode = '22023';
        end if;
        select * into v_payee from public.finance_payee where organisation_id = v_bill.organisation_id;
        if v_payee.organisation_id is not null then
            v_matches := case v_method
                when 'upi' then coalesce(v_account = private.plain_account(v_payee.upi_id), false)
                else coalesce(v_account = private.plain_account(v_payee.account_number), false)
                     and coalesce(private.plain_account(p_payment ->> 'receiver_ifsc') = private.plain_account(v_payee.ifsc), true)
            end;
        end if;
    else
        if coalesce(char_length(private.clean(p_payment ->> 'collector_name')), 0) not between 2 and 120 then
            raise exception 'Enter who is collecting the money.' using errcode = '22023';
        end if;
        v_handover := (p_payment ->> 'handover_at')::timestamptz;
        if v_handover is null or v_handover > now() + interval '31 days' or v_handover < now() - interval '366 days' then
            raise exception 'Enter the date and time the money is handed over.' using errcode = '22023';
        end if;
        if v_method = 'cheque' and coalesce(char_length(private.clean(p_payment ->> 'cheque_number')), 0) not between 4 and 20 then
            raise exception 'Enter the cheque number.' using errcode = '22023';
        end if;
    end if;

    insert into public.school_payments (bill_id, method, amount_paise, reference_number, receiver_name, receiver_account,
                                        receiver_ifsc, paid_on, payee, receiver_matches, collector_name, handover_at,
                                        cheque_number, cheque_bank, declared_by, declared_by_name)
    values (v_bill.id, v_method, v_bill.total_paise,
            case when v_online then private.clean(p_payment ->> 'reference_number') end,
            case when v_online then private.clean(p_payment ->> 'receiver_name') end,
            case when v_online then private.clean(p_payment ->> 'receiver_account') end,
            case when v_method = 'bank' then upper(private.clean(p_payment ->> 'receiver_ifsc')) end,
            v_paid_on,
            case when v_payee.organisation_id is not null
                 then to_jsonb(v_payee) - 'organisation_id' - 'updated_by' - 'updated_at' end,
            v_matches,
            case when not v_online then private.clean(p_payment ->> 'collector_name') end, v_handover,
            case when v_method = 'cheque' then private.clean(p_payment ->> 'cheque_number') end,
            case when v_method = 'cheque' then private.clean(p_payment ->> 'cheque_bank') end,
            auth.uid(), private.my_name())
    returning id into v_id;
    update public.school_bills set status = 'payment_sent' where id = v_bill.id;

    perform private.audit(v_bill.organisation_id, 'finance.payment_entered', 'school_bill', v_bill.id,
        jsonb_strip_nulls(jsonb_build_object('method', v_method, 'amount_paise', v_bill.total_paise,
            'receiver_matches', v_matches,
            'collector', case when not v_online then private.clean(p_payment ->> 'collector_name') end)));
    perform private.notify_finance(v_bill.organisation_id, private.finance_office_users('finance.record', v_bill.organisation_id),
        case when v_matches is false then 'Check the receiver: ' else 'Payment to check: ' end || v_school,
        case when v_online
             then v_school || ' says it sent ' || private.rupees(v_bill.total_paise) || ' for ' || v_bill.bill_number || '.'
                  || case when v_matches is false then ' The receiver is not HSGA''s account on the slip.' else '' end
             else private.clean(p_payment ->> 'collector_name') || ' is collecting ' || private.rupees(v_bill.total_paise)
                  || case when v_method = 'cheque' then ' by cheque' else ' in cash' end || ' from ' || v_school
                  || ' for ' || v_bill.bill_number || '.' end
            || ' Mark it completed when the money reaches HSGA.',
        '/fees/' || v_bill.id, 'school_bill', v_bill.id);
    return v_id;
end;
$$;

-- HSGA checked: the money arrived (completed), or it did not (back to unpaid, with a reason).
create function public.decide_school_payment(p_payment_id uuid, p_received boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_bill public.school_bills := private.lock_bill((select p.bill_id from public.school_payments as p where p.id = p_payment_id));
    v_payment public.school_payments;
    v_note text := case when p_received is true then private.clean(p_note) else private.finance_reason(p_note) end;
begin
    perform private.require_finance(private.is_finance_office(v_bill, 'finance.record'));
    select * into v_payment from public.school_payments where id = p_payment_id;
    if v_payment.status <> 'waiting' then
        raise exception 'This payment has already been checked.' using errcode = '22023';
    end if;
    update public.school_payments
    set status = case when p_received is true then 'confirmed' else 'returned' end, decision_note = v_note,
        decided_by = auth.uid(), decided_by_name = private.my_name(), decided_at = now()
    where id = v_payment.id;
    if p_received is true then
        insert into public.finance_ledger (organisation_id, entry_type, amount_paise, payment_id, created_by, created_by_name)
        values (v_bill.organisation_id, 'payment', v_payment.amount_paise, v_payment.id, auth.uid(), private.my_name());
        update public.school_bills set status = 'completed', completed_at = now() where id = v_bill.id;
    else
        update public.school_bills set status = 'unpaid' where id = v_bill.id;
    end if;
    perform private.audit(v_bill.organisation_id,
        case when p_received is true then 'finance.payment_confirmed' else 'finance.payment_not_received' end,
        'school_bill', v_bill.id,
        jsonb_strip_nulls(jsonb_build_object('amount_paise', v_payment.amount_paise, 'method', v_payment.method, 'reason', v_note)));
    perform private.notify_finance(v_bill.organisation_id, private.finance_school_users(v_bill),
        case when p_received is true then 'Payment received: ' || v_bill.bill_number else 'Payment not received: ' || v_bill.bill_number end,
        case when p_received is true then 'HSGA has received ' || private.rupees(v_payment.amount_paise) || '. Your slip now shows it as paid.'
             else 'HSGA did not receive ' || private.rupees(v_payment.amount_paise) || '. Reason: ' || v_note end,
        '/fees/' || v_bill.id, 'school_bill', v_bill.id);
end;
$$;

-- A confirmed payment that turned out wrong (for example a cheque that bounced):
-- an opposite ledger line, and the bill is unpaid again.
create function public.undo_school_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_bill public.school_bills := private.lock_bill((select p.bill_id from public.school_payments as p where p.id = p_payment_id));
    v_payment public.school_payments;
    v_reason text := private.finance_reason(p_reason);
begin
    perform private.require_finance(private.is_finance_office(v_bill, 'finance.admin'));
    select * into v_payment from public.school_payments where id = p_payment_id;
    if v_payment.status <> 'confirmed' then
        raise exception 'Only a confirmed payment can be undone.' using errcode = '22023';
    end if;
    update public.school_payments
    set status = 'reversed', reversal_reason = v_reason, reversed_at = now(), reversed_by_name = private.my_name()
    where id = v_payment.id;
    insert into public.finance_ledger (organisation_id, entry_type, amount_paise, payment_id, created_by, created_by_name)
    values (v_bill.organisation_id, 'payment_reversal', -v_payment.amount_paise, v_payment.id, auth.uid(), private.my_name());
    update public.school_bills set status = 'unpaid', completed_at = null where id = v_bill.id;
    perform private.audit(v_bill.organisation_id, 'finance.payment_undone', 'school_bill', v_bill.id,
        jsonb_build_object('amount_paise', v_payment.amount_paise, 'reason', v_reason));
    perform private.notify_finance(v_bill.organisation_id, private.finance_school_users(v_bill),
        'Payment undone: ' || v_bill.bill_number,
        private.rupees(v_payment.amount_paise) || ' is to be paid again. Reason: ' || v_reason,
        '/fees/' || v_bill.id, 'school_bill', v_bill.id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Handing over the uniforms
-- ---------------------------------------------------------------------------

-- HSGA marks them sent once the bill is completed; then the school marks them received.
create function public.mark_uniforms(p_bill_id uuid, p_step text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_bill public.school_bills := private.lock_bill(p_bill_id);
begin
    if p_step = 'sent' then
        perform private.require_finance(private.is_finance_office(v_bill, 'finance.record'));
        if v_bill.kind <> 'uniform' or v_bill.status <> 'completed' or v_bill.sent_at is not null then
            raise exception 'Uniforms can be marked sent once, after the payment is completed.' using errcode = '22023';
        end if;
        update public.school_bills
        set sent_at = now(), sent_by_name = private.my_name(), sent_note = private.clean(p_note) where id = v_bill.id;
        perform private.notify_finance(v_bill.organisation_id, private.finance_school_users(v_bill),
            'Your uniforms are on the way', 'HSGA sent the uniforms for ' || v_bill.bill_number || '. Mark them received when they reach the school.',
            '/fees/' || v_bill.id, 'school_bill', v_bill.id);
    elsif p_step = 'received' then
        perform private.require_finance(private.is_bill_school(v_bill));
        if v_bill.sent_at is null or v_bill.received_at is not null then
            raise exception 'Uniforms can be marked received once, after HSGA has sent them.' using errcode = '22023';
        end if;
        update public.school_bills
        set received_at = now(), received_by_name = private.my_name(), received_note = private.clean(p_note) where id = v_bill.id;
        if private.clean(p_note) is not null then
            perform private.notify_finance(v_bill.organisation_id, private.finance_office_users('finance.record', v_bill.organisation_id),
                'Uniforms received: ' || v_bill.bill_number, 'Note from the school: ' || private.clean(p_note),
                '/fees/' || v_bill.id, 'school_bill', v_bill.id);
        end if;
    else
        raise exception 'Unknown step.' using errcode = '22023';
    end if;
    perform private.audit(v_bill.organisation_id, 'finance.uniforms_' || p_step, 'school_bill', v_bill.id,
        jsonb_strip_nulls(jsonb_build_object('note', private.clean(p_note))));
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Reading bills
-- ---------------------------------------------------------------------------

-- The office sees every school's bills; a school its own.
create function public.list_school_bills()
returns table (
    id uuid, bill_number text, kind text, status text, school_id uuid, school_name text, district_name text,
    summary text, total_paise bigint, created_at timestamptz, issued_at timestamptz, completed_at timestamptz,
    payment_method text, collector_name text, handover_at timestamptz, declared_at timestamptz,
    receiver_matches boolean, sent_at timestamptz, received_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    perform private.require_finance(private.is_active_user());
    return query
    select b.id, b.bill_number, b.kind, b.status, b.school_id, s.name, d.name,
           (select string_agg(x.label, ', ' order by x.first)
            from (select case when b.kind = 'uniform' then sum(l.quantity) || ' ' else '' end
                         || private.fee_label(l.fee_type)
                         || case when b.kind = 'uniform' and sum(l.quantity) > 1 then 's' else '' end as label,
                         min(l.position) as first
                  from public.school_bill_lines as l where l.bill_id = b.id group by l.fee_type) as x),
           b.total_paise, b.created_at, b.issued_at, b.completed_at,
           p.method, p.collector_name, p.handover_at, p.declared_at, p.receiver_matches, b.sent_at, b.received_at
    from public.school_bills as b
    join public.schools as s on s.id = b.school_id
    join public.districts as d on d.id = b.district_id
    left join public.school_payments as p on p.bill_id = b.id and p.status in ('waiting', 'confirmed')
    where b.organisation_id in (select o.id from public.organisations as o
                                where private.has_permission_over('finance.read', o.id))
       or b.school_id in (select private.schools_with_permission('finance.school'))
    order by b.created_at desc, b.bill_number desc;
end;
$$;

create function public.school_bill_detail(p_bill_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_bill public.school_bills;
    v_office boolean;
    v_school boolean;
    v_live public.school_payments;
begin
    select * into v_bill from public.school_bills where id = p_bill_id;
    v_office := v_bill.id is not null and private.is_finance_office(v_bill, 'finance.read');
    v_school := v_bill.id is not null and private.is_bill_school(v_bill);
    if not (v_office or v_school) then
        raise exception 'Bill not found' using errcode = '42501';
    end if;
    select * into v_live from public.school_payments as p where p.bill_id = v_bill.id and p.status in ('waiting', 'confirmed');
    return to_jsonb(v_bill) - 'created_by' - 'decided_by' - 'organisation_id' - 'district_id'
        || jsonb_build_object(
            'school', (select jsonb_build_object('name', s.name, 'code', s.code, 'hsgauid', s.hsgauid, 'address', s.address,
                                                 'district', d.name)
                       from public.schools as s join public.districts as d on d.id = s.district_id where s.id = v_bill.school_id),
            'lines', (select jsonb_agg(jsonb_build_object(
                          'id', l.id, 'fee_type', l.fee_type, 'label', private.fee_label(l.fee_type),
                          'description', l.description, 'size', l.size, 'quantity', l.quantity,
                          'unit_paise', l.unit_paise, 'amount_paise', l.amount_paise,
                          -- The set price, to start from when approving.
                          'set_paise', case when v_office and v_bill.status = 'requested' then
                              (select f.amount_paise from public.fee_rates as f
                               where f.organisation_id = v_bill.organisation_id and f.fee_type = l.fee_type) end)
                          order by l.position)
                      from public.school_bill_lines as l where l.bill_id = v_bill.id),
            'payments', (select coalesce(jsonb_agg(to_jsonb(p) - 'bill_id' - 'payee' - 'declared_by' - 'decided_by'
                             || jsonb_build_object(
                                 -- The same reference on another bill: one transfer for two slips, or a mistake.
                                 'reference_used', v_office and p.reference_number is not null and exists (
                                     select 1 from public.school_payments as q join public.school_bills as b on b.id = q.bill_id
                                     where lower(q.reference_number) = lower(p.reference_number) and q.bill_id <> p.bill_id
                                       and q.status in ('waiting', 'confirmed') and b.organisation_id = v_bill.organisation_id))
                             -- The one that counts now, then earlier ones.
                             order by p.status in ('waiting', 'confirmed') desc, p.declared_at desc), '[]'::jsonb)
                         from public.school_payments as p where p.bill_id = v_bill.id),
            -- As it was when the school paid; otherwise as it is now.
            'payee', case when v_bill.issued_at is null then null
                          when v_live.payee is not null then v_live.payee
                          else (select to_jsonb(y) - 'organisation_id' - 'updated_by' - 'updated_at'
                                from public.finance_payee as y where y.organisation_id = v_bill.organisation_id) end,
            'can', jsonb_build_object(
                'decide', v_bill.status = 'requested' and private.is_finance_office(v_bill, 'finance.fees'),
                'withdraw', v_bill.status = 'requested' and v_school,
                'cancel', v_bill.status = 'unpaid' and private.is_finance_office(v_bill, 'finance.fees'),
                'pay', v_bill.status = 'unpaid' and (v_school or private.is_finance_office(v_bill, 'finance.record')),
                'confirm', v_bill.status = 'payment_sent' and private.is_finance_office(v_bill, 'finance.record'),
                'undo', v_bill.status = 'completed' and private.is_finance_office(v_bill, 'finance.admin'),
                'send', v_bill.kind = 'uniform' and v_bill.status = 'completed' and v_bill.sent_at is null
                        and private.is_finance_office(v_bill, 'finance.record'),
                'receive', v_bill.sent_at is not null and v_bill.received_at is null and v_school));
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Expenses
-- ---------------------------------------------------------------------------

create function public.add_expense(p_organisation_id uuid, p_expense jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_amount bigint := private.paise(p_expense ->> 'amount_paise');
    v_on date := (p_expense ->> 'spent_on')::date;
    v_row public.expenses;
begin
    perform private.require_finance(private.has_permission_over('finance.record', p_organisation_id));
    if v_on is null or v_on > private.today_ist() or v_on < private.today_ist() - 366 then
        raise exception 'Enter the date it was spent; it cannot be in the future.' using errcode = '22023';
    end if;
    if coalesce(char_length(private.clean(p_expense ->> 'description')), 0) not between 3 and 300
       or coalesce(char_length(private.clean(p_expense ->> 'paid_to')), 0) not between 2 and 120 then
        raise exception 'Enter what it was for and who was paid.' using errcode = '22023';
    end if;
    insert into public.expenses (organisation_id, expense_number, category, description, paid_to, amount_paise, spent_on,
                                 bill_reference, created_by, created_by_name)
    values (p_organisation_id, private.next_finance_number(p_organisation_id, 'EXP'),
            coalesce(p_expense ->> 'category', 'other'), private.clean(p_expense ->> 'description'),
            private.clean(p_expense ->> 'paid_to'), v_amount, v_on, private.clean(p_expense ->> 'bill_reference'),
            auth.uid(), private.my_name())
    returning * into v_row;
    perform private.audit(p_organisation_id, 'finance.expense_entered', 'expense', v_row.id,
        jsonb_build_object('amount_paise', v_amount));
    perform private.notify_finance(p_organisation_id, private.finance_office_users('finance.admin', p_organisation_id),
        'Expense to approve: ' || private.rupees(v_amount),
        v_row.created_by_name || ' entered ' || v_row.expense_number || ': ' || v_row.description || '.',
        '/finance?tab=expenses', 'expense', v_row.id);
    return v_row.id;
end;
$$;

-- The Super Admin decides; never on an expense they entered themselves.
create function public.decide_expense(p_expense_id uuid, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.expenses;
    v_note text := case when p_approve is true then private.clean(p_note) else private.finance_reason(p_note) end;
begin
    select * into v_row from public.expenses where id = p_expense_id for update;
    perform private.require_finance(v_row.id is not null
        and private.has_permission_over('finance.admin', v_row.organisation_id));
    if v_row.status <> 'submitted' then
        raise exception 'This expense has already been decided.' using errcode = '22023';
    end if;
    if v_row.created_by = auth.uid() then
        raise exception 'You entered this expense, so another Super Admin must approve it.' using errcode = '22023';
    end if;
    update public.expenses
    set status = case when p_approve is true then 'approved' else 'rejected' end, decision_note = v_note,
        decided_by = auth.uid(), decided_by_name = private.my_name(), decided_at = now()
    where id = v_row.id;
    if p_approve is true then
        insert into public.finance_ledger (organisation_id, entry_type, amount_paise, expense_id, created_by, created_by_name)
        values (v_row.organisation_id, 'expense', -v_row.amount_paise, v_row.id, auth.uid(), private.my_name());
    end if;
    perform private.audit(v_row.organisation_id,
        case when p_approve is true then 'finance.expense_approved' else 'finance.expense_rejected' end, 'expense', v_row.id,
        jsonb_strip_nulls(jsonb_build_object('amount_paise', v_row.amount_paise, 'reason', v_note)));
    perform private.notify_finance(v_row.organisation_id, array[v_row.created_by],
        v_row.expense_number || case when p_approve is true then ' approved' else ' rejected' end,
        v_row.description || ', ' || private.rupees(v_row.amount_paise) || coalesce('. ' || v_note, '.'),
        '/finance?tab=expenses', 'expense', v_row.id);
end;
$$;

create function public.undo_expense(p_expense_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.expenses;
    v_reason text := private.finance_reason(p_reason);
begin
    select * into v_row from public.expenses where id = p_expense_id for update;
    perform private.require_finance(v_row.id is not null
        and private.has_permission_over('finance.admin', v_row.organisation_id));
    if v_row.status <> 'approved' then
        raise exception 'Only an approved expense can be undone.' using errcode = '22023';
    end if;
    update public.expenses
    set status = 'reversed', reversal_reason = v_reason, reversed_at = now(), reversed_by_name = private.my_name()
    where id = v_row.id;
    insert into public.finance_ledger (organisation_id, entry_type, amount_paise, expense_id, created_by, created_by_name)
    values (v_row.organisation_id, 'expense_reversal', v_row.amount_paise, v_row.id, auth.uid(), private.my_name());
    perform private.audit(v_row.organisation_id, 'finance.expense_undone', 'expense', v_row.id,
        jsonb_build_object('amount_paise', v_row.amount_paise, 'reason', v_reason));
end;
$$;

create function public.list_expenses(p_organisation_id uuid)
returns table (
    id uuid, expense_number text, category text, description text, paid_to text, amount_paise bigint, spent_on date,
    bill_reference text, status text, created_by_name text, created_at timestamptz, decided_by_name text,
    decided_at timestamptz, decision_note text, reversal_reason text, mine boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    perform private.require_finance(private.has_permission_over('finance.read', p_organisation_id));
    return query
    select e.id, e.expense_number, e.category, e.description, e.paid_to, e.amount_paise, e.spent_on, e.bill_reference,
           e.status, e.created_by_name, e.created_at, e.decided_by_name, e.decided_at, e.decision_note, e.reversal_reason,
           coalesce(e.created_by = auth.uid(), false)
    from public.expenses as e
    where e.organisation_id = p_organisation_id
    order by e.created_at desc;
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Totals
-- ---------------------------------------------------------------------------

-- Collected and spent in the dates (from the ledger); the rest as of now.
-- To be paid = bills sent − money confirmed (PRD §15), since bills are paid in full.
create function public.finance_overview(p_organisation_id uuid, p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    perform private.require_finance(private.has_permission_over('finance.read', p_organisation_id));
    if p_from is null or p_to is null or p_from > p_to then
        raise exception 'Choose a start date on or before the end date.' using errcode = '22023';
    end if;
    return (
        select jsonb_build_object(
            'collected_paise', coalesce(sum(l.amount_paise) filter (
                where l.payment_id is not null and l.entry_date between p_from and p_to), 0),
            'spent_paise', coalesce(-sum(l.amount_paise) filter (
                where l.expense_id is not null and l.entry_date between p_from and p_to), 0),
            'balance_paise', coalesce(sum(l.amount_paise), 0))
        from public.finance_ledger as l where l.organisation_id = p_organisation_id
    ) || (
        select jsonb_build_object(
            'to_be_paid_paise', coalesce(sum(b.total_paise) filter (where b.status in ('unpaid', 'payment_sent')), 0),
            'on_the_way_paise', coalesce(sum(b.total_paise) filter (where b.status = 'payment_sent'), 0),
            'requests', count(*) filter (where b.status = 'requested'),
            'unpaid', count(*) filter (where b.status = 'unpaid'),
            'payments_to_check', count(*) filter (where b.status = 'payment_sent'),
            'uniforms_to_send', count(*) filter (where b.kind = 'uniform' and b.status = 'completed' and b.sent_at is null))
        from public.school_bills as b where b.organisation_id = p_organisation_id
    ) || jsonb_build_object(
        'expenses_to_approve', (select count(*) from public.expenses as e
                                where e.organisation_id = p_organisation_id and e.status = 'submitted'));
end;
$$;

-- ---------------------------------------------------------------------------
-- 11. Audit log labels and report names (two additions each)
-- ---------------------------------------------------------------------------

create or replace function private.audit_entity_label(p_entity_type text, p_entity_id uuid, p_details jsonb)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select case p_entity_type
        when 'member' then
            (select m.full_name || ' (' || m.member_code || ')' from public.members as m where m.id = p_entity_id)
        when 'school' then (select s.name from public.schools as s where s.id = p_entity_id)
        when 'district' then (select d.name from public.districts as d where d.id = p_entity_id)
        when 'unit' then (select u.name from public.units as u where u.id = p_entity_id)
        when 'organisation' then (select o.name from public.organisations as o where o.id = p_entity_id)
        when 'leader_check_in' then
            (select c.user_name || ', ' || s.name || ', ' || to_char(c.check_in_date, 'FMDD Mon YYYY')
             from public.leader_check_ins as c join public.schools as s on s.id = c.school_id
             where c.id = p_entity_id)
        when 'member_requirement_progress' then
            (select m.full_name || ': ' || q.title
             from public.member_requirement_progress as p
             join public.members as m on m.id = p.member_id
             join public.training_requirements as q on q.id = p.requirement_id
             where p.id = p_entity_id)
        when 'member_badge' then
            (select m.full_name || ': ' || b.name || ' badge'
             from public.member_badges as mb
             join public.members as m on m.id = mb.member_id
             join public.badges as b on b.id = mb.badge_id
             where mb.id = p_entity_id)
        when 'training_level' then (select l.name from public.training_levels as l where l.id = p_entity_id)
        when 'training_requirement' then (select q.title from public.training_requirements as q where q.id = p_entity_id)
        when 'badge' then (select b.name || ' badge' from public.badges as b where b.id = p_entity_id)
        when 'certificate' then
            (select coalesce(c.certificate_number, 'Unissued') || ': ' || m.full_name || ', ' || l.name
             from public.certificates as c
             join public.members as m on m.id = c.member_id
             join public.training_levels as l on l.id = c.level_id
             where c.id = p_entity_id)
        when 'certificate_template' then
            (select l.name || ' template'
             from public.certificate_templates as t join public.training_levels as l on l.id = t.level_id
             where t.id = p_entity_id)
        when 'auth_user' then (select p.display_name from public.profiles as p where p.id = p_entity_id)
        when 'document' then private.document_label(p_entity_id)
        when 'user_assignment' then
            (select p.display_name || ' as ' || coalesce(r.name, p_details ->> 'role_code')
             from public.profiles as p
             left join public.roles as r on r.code = p_details ->> 'role_code'
             where p.id = (p_details ->> 'user_id')::uuid)
        when 'school_bill' then
            (select coalesce(b.bill_number, 'Uniform request') || ': ' || s.name
             from public.school_bills as b join public.schools as s on s.id = b.school_id where b.id = p_entity_id)
        when 'expense' then (select x.expense_number || ': ' || x.description from public.expenses as x where x.id = p_entity_id)
        when 'event' then (select e.event_code || ': ' || e.title from public.events as e where e.id = p_entity_id)
    end;
$$;

create or replace function public.log_report_export(p_report text, p_filters jsonb, p_rows integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    v_org uuid;
begin
    if not private.is_active_user() then
        raise exception 'not allowed' using errcode = '42501';
    end if;
    if p_report is null or p_report not in (
        'summary', 'members', 'leader_attendance', 'badges', 'certificates', 'camps', 'school_fees',
        'expenses'
    ) then
        raise exception 'Unknown report.' using errcode = '22023';
    end if;
    if p_rows is null or p_rows < 0 or p_rows > 100000 then
        raise exception 'Invalid row count.' using errcode = '22023';
    end if;
    if p_filters is not null and jsonb_typeof(p_filters) <> 'object' then
        raise exception 'Invalid filters.' using errcode = '22023';
    end if;

    for v_org in
        select distinct a.organisation_id from public.user_assignments as a where a.user_id = auth.uid()
    loop
        perform private.audit(v_org, 'report.exported', 'report', null,
            jsonb_build_object('report', p_report, 'rows', p_rows,
                               'filters', coalesce(p_filters, '{}'::jsonb)));
    end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 12. Who may call
-- ---------------------------------------------------------------------------

revoke all on function public.finance_setup(uuid),
    public.set_fee_rates(uuid, jsonb),
    public.set_finance_payee(uuid, jsonb),
    public.request_uniforms(uuid, jsonb, text),
    public.decide_uniform_request(uuid, boolean, jsonb, text),
    public.bill_schools(uuid[], jsonb, text),
    public.cancel_school_bill(uuid, text),
    public.enter_school_payment(uuid, jsonb),
    public.decide_school_payment(uuid, boolean, text),
    public.undo_school_payment(uuid, text),
    public.mark_uniforms(uuid, text, text),
    public.list_school_bills(),
    public.school_bill_detail(uuid),
    public.add_expense(uuid, jsonb),
    public.decide_expense(uuid, boolean, text),
    public.undo_expense(uuid, text),
    public.list_expenses(uuid),
    public.finance_overview(uuid, date, date)
    from public, anon;
grant execute on function public.finance_setup(uuid),
    public.set_fee_rates(uuid, jsonb),
    public.set_finance_payee(uuid, jsonb),
    public.request_uniforms(uuid, jsonb, text),
    public.decide_uniform_request(uuid, boolean, jsonb, text),
    public.bill_schools(uuid[], jsonb, text),
    public.cancel_school_bill(uuid, text),
    public.enter_school_payment(uuid, jsonb),
    public.decide_school_payment(uuid, boolean, text),
    public.undo_school_payment(uuid, text),
    public.mark_uniforms(uuid, text, text),
    public.list_school_bills(),
    public.school_bill_detail(uuid),
    public.add_expense(uuid, jsonb),
    public.decide_expense(uuid, boolean, text),
    public.undo_expense(uuid, text),
    public.list_expenses(uuid),
    public.finance_overview(uuid, date, date)
    to authenticated;
