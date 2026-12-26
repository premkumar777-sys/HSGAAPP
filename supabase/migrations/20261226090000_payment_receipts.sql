-- Payment receipts in the layout HSGA sent (26 December 2026).
--
-- A school gets a receipt when HSGA marks its payment completed. The receipt has
-- its own number, HSGA/TS/2026-27/RCPT/0001, and keeps the school's and HSGA's
-- details as they were that day. New invoices are numbered the same way,
-- HSGA/TS/2026-27/INV/0001; slips already sent keep their number.
--
-- Also: HSGA's phone, email and website for the top of the receipt, and a
-- "Scarf and badge" line, which may cost ₹0 (included with the other fees).
--
-- Not here, because HSGA has not answered yet: seal, signature, the QR code and
-- the school number format.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

alter table public.finance_payee
    add column office_phone text,
    add column office_email text,
    add column website text,
    add constraint finance_payee_contact_lengths check (
        coalesce(char_length(office_phone), 0) <= 80 and coalesce(char_length(office_email), 0) <= 120
        and coalesce(char_length(website), 0) <= 120);

alter table public.fee_rates
    drop constraint fee_rates_type_valid,
    add constraint fee_rates_type_valid check (
        fee_type in ('registration', 'renewal', 'exam', 'camp', 'uniform_scouts', 'uniform_guides', 'scarf_badge'));
alter table public.school_bill_lines
    drop constraint school_bill_lines_type_valid,
    add constraint school_bill_lines_type_valid check (
        fee_type in ('registration', 'renewal', 'exam', 'camp', 'uniform_scouts', 'uniform_guides', 'scarf_badge'));

-- One for each payment HSGA confirmed. Never changed or deleted: if the payment is
-- undone the receipt no longer counts, and the next payment gets a new one.
create table public.payment_receipts (
    payment_id uuid primary key references public.school_payments (id),
    organisation_id uuid not null references public.organisations (id),
    receipt_number text not null,
    issued_at timestamptz not null,
    school jsonb not null,
    hsga jsonb not null,
    unique (organisation_id, receipt_number)
);
alter table public.payment_receipts enable row level security;
revoke all on public.payment_receipts from public, anon, authenticated;
create trigger payment_receipts_unchangeable before update or delete on public.payment_receipts
    for each row execute function private.refuse_money_change();

-- ---------------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------------

create or replace function private.fee_label(p_type text)
returns text language sql immutable set search_path = '' as $$
    select case p_type when 'registration' then 'Registration fee' when 'renewal' then 'Renewal fee'
                       when 'exam' then 'Exam fee' when 'camp' then 'Camp fee'
                       when 'uniform_scouts' then 'Scout uniform' when 'uniform_guides' then 'Guide uniform'
                       when 'scarf_badge' then 'Scarf and badge' end;
$$;

/** HSGA/TS/2026-27/INV/0001: counts up per financial year (April to March), without gaps. Expenses: EXP-2026-27-0001. */
create or replace function private.next_finance_number(p_organisation_id uuid, p_series text)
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
    return case when p_series = 'EXP' then 'EXP-' || v_year || '-' else 'HSGA/TS/' || v_year || '/' || p_series || '/' end
           || lpad(v_number::text, greatest(4, length(v_number::text)), '0');
end;
$$;

/** The price of one fee. Only scarves and badges may be ₹0: included with the other fees. */
create function private.fee_paise(p_type text, p_value text)
returns bigint language sql immutable set search_path = '' as $$
    select case when p_type = 'scarf_badge' and p_value = '0' then 0 else private.paise(p_value) end;
$$;

/** Writes the receipt of a confirmed payment and returns its number. */
create function private.make_receipt(p_payment_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_number text;
begin
    insert into public.payment_receipts (payment_id, organisation_id, receipt_number, issued_at, school, hsga)
    select p.id, b.organisation_id, private.next_finance_number(b.organisation_id, 'RCPT'), p.decided_at,
           jsonb_strip_nulls(jsonb_build_object(
               'name', s.name, 'number', coalesce(s.hsgauid, s.code), 'address', s.address, 'pin_code', s.pin_code,
               'mandal', s.mandal, 'district', d.name, 'principal', s.principal_name,
               'contact_person', s.coordinator_name, 'phone', s.contact_phone, 'email', s.contact_email)),
           coalesce((select jsonb_strip_nulls(jsonb_build_object(
                                'address', y.address, 'phone', y.office_phone, 'email', y.office_email,
                                'website', y.website, 'bank_name', y.bank_name,
                                'account_number', y.account_number, 'ifsc', y.ifsc))
                     from public.finance_payee as y where y.organisation_id = b.organisation_id), '{}'::jsonb)
    from public.school_payments as p
    join public.school_bills as b on b.id = p.bill_id
    join public.schools as s on s.id = b.school_id
    join public.districts as d on d.id = b.district_id
    where p.id = p_payment_id and p.status = 'confirmed'
    returning receipt_number into strict v_number;
    return v_number;
end;
$$;
revoke all on function private.fee_paise(text, text), private.make_receipt(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. The finance functions, with only the changes above
-- ---------------------------------------------------------------------------

create or replace function public.set_fee_rates(p_organisation_id uuid, p_rates jsonb)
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
        values (p_organisation_id, v_rate.key, private.fee_paise(v_rate.key, v_rate.value), auth.uid())
        on conflict (organisation_id, fee_type) do update
            set amount_paise = excluded.amount_paise, updated_by = auth.uid(), updated_at = now();
    end loop;
    perform private.audit(p_organisation_id, 'finance.fees_changed', 'finance', null,
        jsonb_build_object('old', v_old, 'new', v_old || p_rates));
end;
$$;

create or replace function public.set_finance_payee(p_organisation_id uuid, p_payee jsonb)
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
                                           address, office_phone, office_email, website, updated_by)
    values (p_organisation_id, private.clean(p_payee ->> 'payee_name'), private.clean(p_payee ->> 'bank_name'),
            nullif(regexp_replace(coalesce(p_payee ->> 'account_number', ''), '\s', '', 'g'), ''),
            nullif(upper(regexp_replace(coalesce(p_payee ->> 'ifsc', ''), '\s', '', 'g')), ''),
            private.clean(p_payee ->> 'upi_id'), private.clean(p_payee ->> 'address'),
            private.clean(p_payee ->> 'office_phone'), private.clean(p_payee ->> 'office_email'),
            private.clean(p_payee ->> 'website'), auth.uid())
    on conflict (organisation_id) do update
        set payee_name = excluded.payee_name, bank_name = excluded.bank_name,
            account_number = excluded.account_number, ifsc = excluded.ifsc, upi_id = excluded.upi_id,
            address = excluded.address, office_phone = excluded.office_phone,
            office_email = excluded.office_email, website = excluded.website, updated_by = auth.uid(), updated_at = now()
    returning * into v_new;
    -- Which details changed, not the account numbers themselves.
    perform private.audit(p_organisation_id, 'finance.bank_details_changed', 'finance', null,
        jsonb_build_object('changed', (
            select coalesce(jsonb_agg(n.key order by n.key), '[]'::jsonb)
            from jsonb_each_text(to_jsonb(v_new)) as n
            left join jsonb_each_text(to_jsonb(v_old)) as o on o.key = n.key
            where n.key in ('payee_name', 'bank_name', 'account_number', 'ifsc', 'upi_id', 'address',
                            'office_phone', 'office_email', 'website')
              and n.value is distinct from o.value)));
    -- Changing where the money goes is worth a second look.
    perform private.notify_finance(p_organisation_id, private.finance_office_users('finance.read', p_organisation_id),
        'HSGA''s bank details were changed',
        private.my_name() || ' changed the bank or UPI details printed on the slips. If you did not expect this, check them now.',
        '/finance?tab=fees', 'finance', null);
end;
$$;

-- The same fees for one or more schools: one bill each.
create or replace function public.bill_schools(p_school_ids uuid[], p_lines jsonb, p_note text)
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
    select sum((i ->> 'quantity')::bigint * private.fee_paise(i ->> 'fee_type', i ->> 'unit_paise')) into v_total
    from jsonb_array_elements(p_lines) as i;
    if v_total < 1 then
        raise exception 'The total must be more than ₹0.' using errcode = '22023';
    end if;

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
               (i.item ->> 'quantity')::integer, private.fee_paise(i.item ->> 'fee_type', i.item ->> 'unit_paise')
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

-- HSGA checked: the money arrived (completed, with a receipt), or it did not (back to
-- unpaid, with a reason).
create or replace function public.decide_school_payment(p_payment_id uuid, p_received boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_bill public.school_bills := private.lock_bill((select p.bill_id from public.school_payments as p where p.id = p_payment_id));
    v_payment public.school_payments;
    v_receipt text;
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
        v_receipt := private.make_receipt(v_payment.id);
        update public.school_bills set status = 'completed', completed_at = now() where id = v_bill.id;
    else
        update public.school_bills set status = 'unpaid' where id = v_bill.id;
    end if;
    perform private.audit(v_bill.organisation_id,
        case when p_received is true then 'finance.payment_confirmed' else 'finance.payment_not_received' end,
        'school_bill', v_bill.id,
        jsonb_strip_nulls(jsonb_build_object('amount_paise', v_payment.amount_paise, 'method', v_payment.method, 'receipt', v_receipt,
                                             'reason', v_note)));
    perform private.notify_finance(v_bill.organisation_id, private.finance_school_users(v_bill),
        case when p_received is true then 'Payment received: ' || v_bill.bill_number else 'Payment not received: ' || v_bill.bill_number end,
        case when p_received is true then 'HSGA has received ' || private.rupees(v_payment.amount_paise) || '. Your receipt ' || v_receipt || ' is ready.'
             else 'HSGA did not receive ' || private.rupees(v_payment.amount_paise) || '. Reason: ' || v_note end,
        '/fees/' || v_bill.id, 'school_bill', v_bill.id);
end;
$$;

create or replace function public.school_bill_detail(p_bill_id uuid)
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
                                 'receipt_number', (select r.receipt_number from public.payment_receipts as r
                                                    where r.payment_id = p.id),
                                 -- The same reference on another bill: one transfer for two slips, or a mistake.
                                 'reference_used', v_office and p.reference_number is not null and exists (
                                     select 1 from public.school_payments as q join public.school_bills as b on b.id = q.bill_id
                                     where lower(q.reference_number) = lower(p.reference_number) and q.bill_id <> p.bill_id
                                       and q.status in ('waiting', 'confirmed') and b.organisation_id = v_bill.organisation_id))
                             -- The one that counts now, then earlier ones.
                             order by p.status in ('waiting', 'confirmed') desc, p.declared_at desc), '[]'::jsonb)
                         from public.school_payments as p where p.bill_id = v_bill.id),
            -- Only while the payment counts: an undone payment has no valid receipt.
            'receipt', (select jsonb_build_object('number', r.receipt_number, 'issued_at', r.issued_at,
                                                  'school', r.school, 'hsga', r.hsga)
                        from public.payment_receipts as r where r.payment_id = v_live.id),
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
-- 4. Payments completed before today get their receipt too
-- ---------------------------------------------------------------------------

do $$
declare
    v_id uuid;
begin
    for v_id in select p.id from public.school_payments as p where p.status = 'confirmed' order by p.decided_at, p.id loop
        perform private.make_receipt(v_id);
    end loop;
end;
$$;
