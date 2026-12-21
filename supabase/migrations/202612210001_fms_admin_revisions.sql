-- Additive single-company FMS beta. No access through client roles.
create table public.fms_admin_revisions (
  company_id uuid not null references public.company_settings(id),
  revision bigint not null check (revision>0),
  employee_id uuid not null,
  recorded_at timestamptz not null default now(),
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=3000000),
  primary key(company_id,revision)
);
alter table public.fms_admin_revisions enable row level security;
revoke all on public.fms_admin_revisions from public,anon,authenticated,service_role;
grant select,insert on public.fms_admin_revisions to service_role;
