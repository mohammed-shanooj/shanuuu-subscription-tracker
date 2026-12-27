-- Additive migration: display IDs and authoritative future paid entitlement.
-- Internal auth UUIDs, users, passwords and provider configuration are unchanged.
begin;
lock table auth.users in share row exclusive mode;
create schema tracker_private;
revoke all on schema tracker_private from public, anon, authenticated;
create sequence tracker_private.member_number_seq as bigint start with 11111;
revoke all on sequence tracker_private.member_number_seq from public, anon, authenticated;
create table public.tracker_members (
    user_id uuid primary key references auth.users(id) on delete cascade,
    member_number bigint not null unique default nextval('tracker_private.member_number_seq'::regclass),
    paid_plan text check (paid_plan in ('monthly','quarterly','halfyearly','yearly')),
    paid_until timestamptz,
    check ((paid_plan is null) = (paid_until is null))
);
alter table public.tracker_members enable row level security;
revoke all on public.tracker_members from public, anon, authenticated;
grant select on public.tracker_members to authenticated;
grant select, update on public.tracker_members to service_role;
create policy tracker_member_read_own on public.tracker_members
    for select to authenticated using ((select auth.uid()) = user_id);
do $$
declare registered record;
begin
    for registered in select id from auth.users order by created_at asc nulls last, id asc loop
        insert into public.tracker_members(user_id) values (registered.id);
    end loop;
end $$;
create function tracker_private.register_tracker_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
    insert into public.tracker_members(user_id) values (new.id);
    return new;
end $$;
revoke all on function tracker_private.register_tracker_member() from public, anon, authenticated;
create trigger tracker_assign_member_number after insert on auth.users
    for each row execute function tracker_private.register_tracker_member();
commit;
