-- Pending migration, not yet applied. Apply only before deploying the verified payment backend.
-- A lifetime entitlement has a plan value but no end date; all other paid plans must expire.
-- Server-verified trials share the entitlement fields; the payment service must
-- enforce one trial per user using the retained trial_verified_at marker.
begin;
alter table public.tracker_members
  drop constraint tracker_members_paid_plan_check,
  drop constraint tracker_members_check,
  add column trial_verified_at timestamptz;
alter table public.tracker_members
  add constraint tracker_members_paid_plan_check
    check (paid_plan in ('monthly','quarterly','halfyearly','yearly','lifetime','trial')),
  add constraint tracker_members_entitlement_check
    check (
      case
        when paid_plan is null then paid_until is null
        when paid_plan = 'lifetime' then paid_until is null
        else paid_until is not null
      end
    );
commit;
