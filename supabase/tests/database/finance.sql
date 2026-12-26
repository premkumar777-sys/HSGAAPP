begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(76);

-- Synthetic fixtures only.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    ('1fa00000-0000-0000-0000-000000000001', 'admin@finance.test.invalid', '{}', '{}'),
    ('1fa00000-0000-0000-0000-000000000002', 'secretary@finance.test.invalid', '{}', '{}'),
    ('1fa00000-0000-0000-0000-000000000003', 'treasurer@finance.test.invalid', '{}', '{}'),
    ('1fa00000-0000-0000-0000-000000000004', 'coordinator-one@finance.test.invalid', '{}', '{}'),
    ('1fa00000-0000-0000-0000-000000000005', 'coordinator-two@finance.test.invalid', '{}', '{}'),
    ('1fa00000-0000-0000-0000-000000000006', 'district@finance.test.invalid', '{}', '{}'),
    ('1fa00000-0000-0000-0000-000000000007', 'admin-two@finance.test.invalid', '{}', '{}');
insert into public.organisations (id, name, code) values
    ('2fa00000-0000-0000-0000-000000000001', 'Fictional Organisation Finance', 'FIN'),
    ('2fa00000-0000-0000-0000-000000000002', 'Another Organisation', 'FI2');
insert into public.districts (id, organisation_id, name, code) values
    ('3fa00000-0000-0000-0000-000000000001', '2fa00000-0000-0000-0000-000000000001', 'Finance District', 'FD1');
insert into public.schools (id, organisation_id, district_id, name, code) values
    ('4fa00000-0000-0000-0000-000000000001', '2fa00000-0000-0000-0000-000000000001',
     '3fa00000-0000-0000-0000-000000000001', 'Finance School One', 'FS1'),
    ('4fa00000-0000-0000-0000-000000000002', '2fa00000-0000-0000-0000-000000000001',
     '3fa00000-0000-0000-0000-000000000001', 'Finance School Two', 'FS2');
update public.schools set principal_name = 'Test Principal' where id = '4fa00000-0000-0000-0000-000000000001';
insert into public.user_assignments (user_id, role_id, organisation_id, district_id, school_id)
select u.id, r.id, '2fa00000-0000-0000-0000-000000000001', u.district, u.school
from (values
    ('1fa00000-0000-0000-0000-000000000001'::uuid, 'super_admin', null::uuid, null::uuid),
    ('1fa00000-0000-0000-0000-000000000002'::uuid, 'secretary', null, null),
    ('1fa00000-0000-0000-0000-000000000003'::uuid, 'treasurer', null, null),
    ('1fa00000-0000-0000-0000-000000000004'::uuid, 'school_coordinator', '3fa00000-0000-0000-0000-000000000001'::uuid,
     '4fa00000-0000-0000-0000-000000000001'::uuid),
    ('1fa00000-0000-0000-0000-000000000005'::uuid, 'school_coordinator', '3fa00000-0000-0000-0000-000000000001'::uuid,
     '4fa00000-0000-0000-0000-000000000002'::uuid),
    ('1fa00000-0000-0000-0000-000000000006'::uuid, 'district_official', '3fa00000-0000-0000-0000-000000000001'::uuid, null),
    ('1fa00000-0000-0000-0000-000000000007'::uuid, 'super_admin', null, null)
) as u (id, role, district, school)
join public.roles as r on r.code = u.role;

create function pg_temp.act_as(p_n integer) returns void language sql as $$
    select set_config('request.jwt.claim.sub', '1fa00000-0000-0000-0000-00000000000' || p_n, true),
           set_config('request.jwt.claims', json_build_object('sub', '1fa00000-0000-0000-0000-00000000000' || p_n,
                                                              'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Asia/Kolkata')::date; $$;
create function pg_temp.org() returns uuid language sql as $$ select '2fa00000-0000-0000-0000-000000000001'::uuid; $$;
create temp table ref (name text primary key, id uuid);
grant all on ref to authenticated;
create function pg_temp.r(p text) returns uuid language sql as $$ select id from ref where name = p; $$;
create function pg_temp.payment(p_bill text) returns uuid language sql as $$
    select (public.school_bill_detail(pg_temp.r(p_bill)) -> 'payments' -> 0 ->> 'id')::uuid; $$;
create function pg_temp.status(p_bill text) returns text language sql as $$
    select public.school_bill_detail(pg_temp.r(p_bill)) ->> 'status'; $$;
create function pg_temp.receipt(p_bill text) returns jsonb language sql as $$
    select public.school_bill_detail(pg_temp.r(p_bill)) -> 'receipt'; $$;
create function pg_temp.upi(p_amount bigint, p_to text) returns jsonb language sql as $$
    select jsonb_build_object('method', 'upi', 'amount_paise', p_amount, 'reference_number', 'UTR-0001',
                              'receiver_name', 'HSGA', 'receiver_account', p_to, 'paid_on', pg_temp.today()); $$;

set local role authenticated;

-- Fees and bank details -----------------------------------------------------------

select pg_temp.act_as(3);
select extensions.throws_ok($$select public.set_fee_rates(pg_temp.org(), '{"exam": 50000}')$$, '42501', null,
    'the Treasurer does not set the fees');
select pg_temp.act_as(2);
select extensions.lives_ok($$select public.set_fee_rates(pg_temp.org(), '{"exam": 50000, "uniform_scouts": 60000}')$$,
    'the Secretary sets the fees');
select extensions.throws_ok($$select public.set_fee_rates(pg_temp.org(), '{"exam": -5}')$$, '22023', null, 'never below zero');
select extensions.throws_ok($$select public.set_finance_payee(pg_temp.org(), '{"payee_name": "X", "upi_id": "x@bank"}')$$,
    '42501', null, 'only the Super Admin changes the bank details');
select pg_temp.act_as(1);
select extensions.lives_ok(
    $$select public.set_finance_payee(pg_temp.org(), '{"payee_name": "HSGA Test", "bank_name": "Test Bank",
      "account_number": "0000 1111 2222", "ifsc": "test0000001", "upi_id": "HSGA.test@bank", "address": "Test Office",
      "office_phone": "000 000", "office_email": "office@finance.test.invalid", "website": "finance.test.invalid"}')$$, 'and does');
select extensions.is(public.finance_setup(pg_temp.org()) -> 'payee' ->> 'office_phone', '000 000', 'with HSGA''s phone for the receipt');
select extensions.throws_ok($$select public.set_fee_rates(pg_temp.org(), '{"exam": 0}')$$, '22023', null, 'a fee is never ₹0');
select extensions.lives_ok($$select public.set_fee_rates(pg_temp.org(), '{"scarf_badge": 0}')$$, 'except scarves and badges, which can be included');
select extensions.is(public.finance_setup(pg_temp.org()) -> 'payee' ->> 'account_number', '000011112222', 'spaces are removed');
reset role;
select extensions.is(
    (select count(*)::integer from public.audit_events where action = 'finance.bank_details_changed' and details::text like '%0000%'),
    0, 'account numbers are not copied to the audit log');
set local role authenticated;
select pg_temp.act_as(4);
select extensions.throws_ok($$select public.finance_setup(pg_temp.org())$$, '42501', null, 'a school does not open the HSGA setup');

-- A uniform request -----------------------------------------------------------------

insert into ref select 'uniform', public.request_uniforms('4fa00000-0000-0000-0000-000000000001',
    '[{"wing": "scouts", "size": "M", "quantity": 6}, {"wing": "guides", "size": "S", "quantity": 4}]', 'For the new unit');
select extensions.throws_ok(
    $$select public.request_uniforms('4fa00000-0000-0000-0000-000000000002', '[{"wing": "scouts", "size": "M", "quantity": 1}]', null)$$,
    '42501', null, 'not for another school');
select extensions.throws_ok(
    $$select public.request_uniforms('4fa00000-0000-0000-0000-000000000001', '[{"wing": "scouts", "size": "M", "quantity": 0}]', null)$$,
    '22023', null, 'a number is needed');
select extensions.results_eq($$select summary, status, total_paise from public.list_school_bills()$$,
    $$values ('6 Scout uniforms, 4 Guide uniforms'::text, 'requested'::text, null::bigint)$$, 'the school sees its request, no cost yet');
select extensions.throws_ok($$select public.decide_uniform_request(pg_temp.r('uniform'), true, '{}', null)$$, '42501', null,
    'a school cannot approve its own request');
select pg_temp.act_as(5);
select extensions.is((select count(*)::integer from public.list_school_bills()), 0, 'another school sees nothing');
select extensions.throws_ok($$select public.school_bill_detail(pg_temp.r('uniform'))$$, '42501', null, 'nor opens it');
select pg_temp.act_as(6);
select extensions.is((select count(*)::integer from public.list_school_bills()), 0, 'a District Official has no finance');
select pg_temp.act_as(3);
select extensions.throws_ok($$select public.decide_uniform_request(pg_temp.r('uniform'), true, '{}', null)$$, '42501', null,
    'the Treasurer does not approve requests');
select pg_temp.act_as(2);
select extensions.is((select count(*)::integer from public.notifications where title like 'Uniform request: %'), 1, 'the Secretary is told');
select extensions.is(public.school_bill_detail(pg_temp.r('uniform')) -> 'lines' -> 0 ->> 'set_paise', '60000', 'the set price is offered');
select extensions.throws_ok($$select public.decide_uniform_request(pg_temp.r('uniform'), true, '{}', null)$$, '22023',
    'Enter the price of each uniform.', 'every line needs a price');
select extensions.throws_ok($$select public.decide_uniform_request(pg_temp.r('uniform'), false, null, ' ')$$, '22023', null,
    'rejecting needs a reason');
select public.decide_uniform_request(pg_temp.r('uniform'), true,
    (select jsonb_object_agg(l ->> 'id', case l ->> 'size' when 'M' then 60000 else 55050 end)
     from jsonb_array_elements(public.school_bill_detail(pg_temp.r('uniform')) -> 'lines') as l), null);
select extensions.is(public.school_bill_detail(pg_temp.r('uniform')) ->> 'total_paise', '580200', '6 × ₹600 + 4 × ₹550.50');
select extensions.matches(public.school_bill_detail(pg_temp.r('uniform')) ->> 'bill_number', '^HSGA/TS/20[0-9]{2}-[0-9]{2}/INV/0001$', 'the slip gets a number');

-- Paying online ----------------------------------------------------------------------

select pg_temp.act_as(4);
select extensions.is(public.school_bill_detail(pg_temp.r('uniform')) -> 'payee' ->> 'upi_id', 'HSGA.test@bank', 'the slip shows where to pay');
select extensions.throws_ok($$select public.enter_school_payment(pg_temp.r('uniform'), pg_temp.upi(100000, 'hsga.test@bank'))$$,
    '22023', 'Pay the full amount in one payment: ₹5802.', 'no part payments');
select extensions.throws_ok($$select public.enter_school_payment(pg_temp.r('uniform'), pg_temp.upi(580200, 'hsga.test@bank') - 'reference_number')$$,
    '22023', 'Enter the payment reference number.', 'the reference number is needed');
select public.enter_school_payment(pg_temp.r('uniform'), pg_temp.upi(580200, 'someone.else@bank'));
select extensions.is(pg_temp.status('uniform'), 'payment_sent', 'the bill waits for HSGA to check');
select extensions.is(public.school_bill_detail(pg_temp.r('uniform')) -> 'payments' -> 0 ->> 'receiver_matches', 'false', 'a wrong receiver is marked');
select extensions.throws_ok($$select public.enter_school_payment(pg_temp.r('uniform'), pg_temp.upi(580200, 'hsga.test@bank'))$$,
    '22023', null, 'one payment at a time');
select extensions.throws_ok($$select public.decide_school_payment(pg_temp.payment('uniform'), true, null)$$, '42501', null,
    'a school cannot mark its own payment completed');
select pg_temp.act_as(3);
select extensions.is((select count(*)::integer from public.notifications where title like 'Check the receiver: %'), 1, 'the Treasurer is warned');
select extensions.throws_ok($$select public.decide_school_payment(pg_temp.payment('uniform'), false, null)$$, '22023', null, 'a reason is needed');
select public.decide_school_payment(pg_temp.payment('uniform'), false, 'It went to another account');
select extensions.is(pg_temp.status('uniform'), 'unpaid', 'back to unpaid');
select extensions.throws_ok($$select public.mark_uniforms(pg_temp.r('uniform'), 'sent', null)$$, '22023', null, 'uniforms wait for the money');
select pg_temp.act_as(4);
select public.enter_school_payment(pg_temp.r('uniform'), pg_temp.upi(580200, ' HSGA.TEST@bank'));
select extensions.is(public.school_bill_detail(pg_temp.r('uniform')) -> 'payments' -> 0 ->> 'receiver_matches', 'true', 'the right receiver, spaces and capitals aside');
select pg_temp.act_as(3);
select public.decide_school_payment(pg_temp.payment('uniform'), true, null);
select extensions.is(pg_temp.status('uniform'), 'completed', 'completed once HSGA confirms');
select extensions.matches(pg_temp.receipt('uniform') ->> 'number', '^HSGA/TS/20[0-9]{2}-[0-9]{2}/RCPT/0001$', 'the first receipt');
select extensions.throws_ok($$select public.decide_school_payment(pg_temp.payment('uniform'), true, null)$$, '22023', null, 'only once');
select public.mark_uniforms(pg_temp.r('uniform'), 'sent', 'By bus');
select pg_temp.act_as(4);
select extensions.lives_ok($$select public.mark_uniforms(pg_temp.r('uniform'), 'received', null)$$, 'the school marks them received');
select extensions.is((select count(*)::integer from public.notifications where body like '%Your receipt HSGA/TS/%/RCPT/0001 is ready.'), 1,
    'the school is told its receipt number');
select extensions.is(pg_temp.receipt('uniform') -> 'hsga' ->> 'address', 'Test Office', 'the school opens its receipt, with HSGA''s address');
select extensions.is(pg_temp.receipt('uniform') -> 'school' ->> 'principal', 'Test Principal', 'and the principal');
select pg_temp.act_as(5);
select extensions.throws_ok($$select public.school_bill_detail(pg_temp.r('uniform'))$$, '42501', null, 'another school does not');

-- What is on a receipt stays, whatever changes later.
reset role;
update public.schools set principal_name = 'New Principal' where id = '4fa00000-0000-0000-0000-000000000001';
update public.finance_payee set address = 'New Office' where organisation_id = pg_temp.org();
set local role authenticated;
select pg_temp.act_as(4);
select extensions.is(pg_temp.receipt('uniform') -> 'school' ->> 'principal', 'Test Principal', 'a new principal does not change it');
select extensions.is(pg_temp.receipt('uniform') -> 'hsga' ->> 'address', 'Test Office', 'nor a new office');

-- Fees billed by HSGA, paid in cash and by cheque --------------------------------------

select pg_temp.act_as(2);
select extensions.is(public.bill_schools(array['4fa00000-0000-0000-0000-000000000001', '4fa00000-0000-0000-0000-000000000002']::uuid[],
    '[{"fee_type": "exam", "quantity": 20, "unit_paise": 5000}, {"fee_type": "renewal", "quantity": 1, "unit_paise": 100000}]', null),
    2, 'one bill for each school');
select extensions.throws_ok($$select public.bill_schools(array['4fa00000-0000-0000-0000-000000000001']::uuid[],
    '[{"fee_type": "exam", "quantity": 1, "unit_paise": 0}]', null)$$, '22023', null, 'an exam fee of ₹0 is refused');
select extensions.throws_ok($$select public.bill_schools(array['4fa00000-0000-0000-0000-000000000001']::uuid[],
    '[{"fee_type": "scarf_badge", "quantity": 50, "unit_paise": 0}]', null)$$, '22023', 'The total must be more than ₹0.',
    'a slip of ₹0 is refused');
select extensions.throws_ok($$select public.bill_schools(array['4fa00000-0000-0000-0000-000000000009']::uuid[],
    '[{"fee_type": "exam", "quantity": 1, "unit_paise": 5000}]', null)$$, '22023', null, 'an unknown school is refused');
insert into ref select 'fees', id from public.list_school_bills() where school_name = 'Finance School Two';
select pg_temp.act_as(5);
select extensions.is((select total_paise from public.list_school_bills()), 200000::bigint, '20 × ₹50 + ₹1,000');
select extensions.throws_ok($$select public.enter_school_payment(pg_temp.r('fees'), '{"method": "cash", "amount_paise": 200000}')$$,
    '22023', 'Enter who is collecting the money.', 'cash needs the collector');
select public.enter_school_payment(pg_temp.r('fees'), jsonb_build_object('method', 'cheque', 'amount_paise', 200000,
    'collector_name', 'Test Scout Master', 'handover_at', now() + interval '2 hours', 'cheque_number', '123456'));
select extensions.is((select collector_name from public.list_school_bills()), 'Test Scout Master', 'who has the money is visible');
select extensions.is(pg_temp.receipt('fees'), 'null'::jsonb, 'no receipt before HSGA has the money');
select pg_temp.act_as(3);
select public.decide_school_payment(pg_temp.payment('fees'), true, null);
select extensions.matches(pg_temp.receipt('fees') ->> 'number', '/RCPT/0002$', 'the next number, without a gap');
select extensions.throws_ok($$select public.undo_school_payment(pg_temp.payment('fees'), 'Cheque bounced')$$, '42501', null,
    'the Treasurer cannot undo a completed payment');
select pg_temp.act_as(1);
select public.undo_school_payment(pg_temp.payment('fees'), 'Cheque bounced');
select extensions.is(pg_temp.status('fees'), 'unpaid', 'a bounced cheque makes the bill unpaid again');
select extensions.is(pg_temp.receipt('fees'), 'null'::jsonb, 'and its receipt no longer counts');
select extensions.matches(public.school_bill_detail(pg_temp.r('fees')) -> 'payments' -> 0 ->> 'receipt_number', '/RCPT/0002$',
    'but the number stays with the undone payment');
select extensions.throws_ok($$select public.cancel_school_bill(pg_temp.r('fees'), '')$$, '22023', null, 'cancelling needs a reason');
select extensions.lives_ok($$select public.cancel_school_bill(pg_temp.r('fees'), 'Billed by mistake')$$, 'HSGA cancels an unpaid bill');

-- A slip with an included item, like HSGA's sample ----------------------------------------
-- (undone at the end, so the totals below stay as they were)

select public.bill_schools(array['4fa00000-0000-0000-0000-000000000002']::uuid[],
    '[{"fee_type": "registration", "quantity": 50, "unit_paise": 10000}, {"fee_type": "scarf_badge", "quantity": 50, "unit_paise": 0}]', null);
insert into ref select 'included', id from public.list_school_bills() where school_name = 'Finance School Two' and status = 'unpaid';
select extensions.is(public.school_bill_detail(pg_temp.r('included')) ->> 'total_paise', '500000', '50 × ₹100, scarves included');
select public.enter_school_payment(pg_temp.r('included'), jsonb_build_object('method', 'cash', 'amount_paise', 500000,
    'collector_name', 'Test Scout Master', 'handover_at', now()));
select public.decide_school_payment(pg_temp.payment('included'), true, null);
select extensions.matches(pg_temp.receipt('included') ->> 'number', '/RCPT/0003$', 'a number is never used twice, even after an undone payment');

select public.undo_school_payment(pg_temp.payment('included'), 'Only a test');
select public.cancel_school_bill(pg_temp.r('included'), 'Only a test');

-- Expenses and totals --------------------------------------------------------------------

select pg_temp.act_as(3);
insert into ref select 'expense', public.add_expense(pg_temp.org(), jsonb_build_object('category', 'camp', 'description', 'Tents for the camp',
    'paid_to', 'Test Tent House', 'amount_paise', 80000, 'spent_on', pg_temp.today()));
select extensions.throws_ok($$select public.decide_expense(pg_temp.r('expense'), true, null)$$, '42501', null, 'the Treasurer cannot approve');
select extensions.is(public.finance_overview(pg_temp.org(), pg_temp.today(), pg_temp.today()) ->> 'spent_paise', '0', 'it does not count yet');
select pg_temp.act_as(1);
select public.decide_expense(pg_temp.r('expense'), true, null);
insert into ref select 'own', public.add_expense(pg_temp.org(), jsonb_build_object('description', 'Own expense', 'paid_to', 'Someone',
    'amount_paise', 100, 'spent_on', pg_temp.today()));
select extensions.throws_ok($$select public.decide_expense(pg_temp.r('own'), true, null)$$, '22023', null, 'nobody approves their own expense');
select extensions.results_eq(
    $$select o ->> 'collected_paise', o ->> 'spent_paise', o ->> 'balance_paise', o ->> 'to_be_paid_paise', o ->> 'expenses_to_approve'
      from public.finance_overview(pg_temp.org(), pg_temp.today(), pg_temp.today()) as o$$,
    $$values ('580200', '80000', '500200', '200000', '1')$$, 'collected, spent, balance and still to be paid');
select pg_temp.act_as(4);
select extensions.throws_ok($$select public.finance_overview(pg_temp.org(), pg_temp.today(), pg_temp.today())$$, '42501', null,
    'a school does not see HSGA''s totals');
select extensions.throws_ok($$select * from public.list_expenses(pg_temp.org())$$, '42501', null, 'nor its expenses');
select extensions.throws_ok($$select * from public.finance_ledger$$, '42501', null, 'and no table is open directly');

reset role;
select extensions.throws_ok($$update public.finance_ledger set amount_paise = 1$$, '42501', null, 'the ledger cannot be changed, even by the server');
select extensions.throws_ok($$update public.school_payments set amount_paise = 1$$, '42501', null, 'nor what was paid');
select extensions.throws_ok($$update public.payment_receipts set receipt_number = 'X'$$, '42501', null, 'nor a receipt');
select extensions.throws_ok($$delete from public.payment_receipts$$, '42501', null, 'which is not deleted either');
set local role anon;
select extensions.throws_ok($$select * from public.list_school_bills()$$, '42501', null, 'nothing without signing in');

select * from extensions.finish();
rollback;
