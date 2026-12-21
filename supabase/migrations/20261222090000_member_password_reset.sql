-- A leader resets a member's app password.
--
-- Members sign in with their Member ID; their account has no real email
-- (<member id>@members.hsga-tg.invalid), so "Forgot password?" by email
-- cannot reach them. Whoever may create the member's sign-in (members.manage
-- over the member) may give them a new temporary password instead.
--
-- The create-member-login Edge Function checks the caller with
-- member_login_target (caller's token), then calls this with the service
-- role and sets the new password. Staff reset their own password by email.

/**
 * Service role only: marks the member's account as needing a new password,
 * ends all of its sessions and audits the reset as the leader who asked.
 * Returns the account to give the temporary password to.
 */
create function public.prepare_member_password_reset(p_member_id uuid, p_actor_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_row public.members%rowtype;
begin
    select * into v_row from public.members where id = p_member_id;
    if v_row.id is null then
        raise exception 'Member not found' using errcode = '22023';
    end if;
    if v_row.user_id is null then
        raise exception 'This member has no app sign-in yet' using errcode = '22023';
    end if;

    update public.profiles set must_change_password = true where id = v_row.user_id;
    -- Signs the member out everywhere (refresh tokens go with their session).
    delete from auth.sessions where user_id = v_row.user_id;

    insert into public.audit_events (actor_user_id, organisation_id, action, entity_type, entity_id, details)
    values (p_actor_user_id, v_row.organisation_id, 'member_login.password_reset', 'member', p_member_id,
            jsonb_build_object('user_id', v_row.user_id));

    return v_row.user_id;
end;
$$;

revoke all on function public.prepare_member_password_reset(uuid, uuid) from public, anon, authenticated;
grant execute on function public.prepare_member_password_reset(uuid, uuid) to service_role;
