-- Test-only checkout records. Real tracker_members entitlements are never modified.
create table if not exists public.razorpay_test_checkouts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 plan text not null check (plan in ('trial','monthly','quarterly','halfyearly','yearly','lifetime')),
 billing_mode text not null check (billing_mode in ('prepaid','auto_renew')),
 amount_paise integer not null,
 status text not null default 'creating' check (status in ('creating','open','verified','refund_pending','cancelled','expired','failed')),
 provider_id text unique,
 provider_plan_id text,
 checkout_url text,
 payment_id text unique,
 provider_state text,
 paid_until timestamptz,
 verified_at timestamptz,
 refund_id text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check ((plan,amount_paise) in (('trial',100),('monthly',7900),('quarterly',19900),('halfyearly',37900),('yearly',64900),('lifetime',99900))),
 check (billing_mode='prepaid' or plan not in ('trial','lifetime'))
);
alter table public.razorpay_test_checkouts enable row level security;
revoke all on public.razorpay_test_checkouts from public, anon, authenticated;
grant select, insert, update, delete on public.razorpay_test_checkouts to service_role;
create index if not exists razorpay_test_user_created_idx on public.razorpay_test_checkouts(user_id,created_at desc);
create unique index if not exists razorpay_test_one_pending_idx on public.razorpay_test_checkouts(user_id) where status in ('creating','open','refund_pending');
create unique index if not exists razorpay_test_one_trial_idx on public.razorpay_test_checkouts(user_id) where plan='trial' and status in ('creating','open','refund_pending','verified');
