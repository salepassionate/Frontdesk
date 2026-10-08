create function public.assert_true(value boolean, message text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAILED: %', message; end if; end;
$$;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
insert into public.businesses(id, name, industry, opening_hours)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Test Salon A', 'salon', (select jsonb_agg(jsonb_build_object('day', day, 'open', '09:00', 'close', '18:00', 'closed', false) order by day) from generate_series(0,6) day));
insert into public.services(id, business_id, name, duration_minutes) values ('aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Haircut', 30);
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select public.assert_true((select count(*) = 0 from public.businesses), 'tenant B cannot read tenant A');
select public.assert_true((select count(*) = 0 from public.services), 'tenant B cannot read tenant A services');
insert into public.businesses(id, name, industry, opening_hours)
values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Test Salon B', 'salon', (select jsonb_agg(jsonb_build_object('day', day, 'open', '09:00', 'close', '18:00', 'closed', false) order by day) from generate_series(0,6) day));
insert into public.services(id, business_id, name, duration_minutes) values ('bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Haircut', 30);
do $$ begin
  begin
    insert into public.services(business_id, name, duration_minutes) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Forbidden', 30);
    raise exception 'FAILED: cross-tenant service insert accepted';
  exception when insufficient_privilege then null; end;
  update public.businesses set name = 'Forbidden' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if found then raise exception 'FAILED: cross-tenant update accepted'; end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
insert into public.appointments(id, business_id, service_id, customer_name, customer_phone, starts_at, ends_at)
values ('aaaaaaaa-2222-4222-8222-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', 'Test Person', '+251911000000', ((now() at time zone 'Africa/Addis_Ababa')::date + 1 + time '09:00') at time zone 'Africa/Addis_Ababa', now());
select public.assert_true((select ends_at - starts_at = interval '30 minutes' from public.appointments), 'database computes duration');
do $$ begin
  begin
    insert into public.appointments(business_id, service_id, customer_name, customer_phone, starts_at, ends_at)
    select business_id, service_id, customer_name, customer_phone, starts_at + interval '15 minutes', ends_at from public.appointments;
    raise exception 'FAILED: overlap accepted';
  exception when exclusion_violation then null; end;
  begin
    insert into public.appointments(business_id, service_id, customer_name, customer_phone, starts_at, ends_at)
    select business_id, service_id, customer_name, customer_phone, starts_at - interval '1 hour', ends_at from public.appointments;
    raise exception 'FAILED: outside-hours booking accepted';
  exception when raise_exception then if SQLERRM not like '%opening hours%' then raise; end if; end;
  begin
    insert into public.appointments(business_id, service_id, customer_name, customer_phone, starts_at, ends_at)
    select business_id, 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb', customer_name, customer_phone, starts_at, ends_at from public.appointments;
    raise exception 'FAILED: cross-tenant service booking accepted';
  exception when raise_exception then if SQLERRM not like '%active service%' then raise; end if; end;
  begin
    update public.appointments set status = 'completed';
    raise exception 'FAILED: future appointment completed';
  exception when raise_exception then if SQLERRM not like '%before its end%' then raise; end if; end;
end $$;
insert into public.appointments(business_id, service_id, customer_name, customer_phone, starts_at, ends_at)
select business_id, service_id, customer_name, customer_phone, ends_at, ends_at + interval '30 minutes' from public.appointments;
select public.assert_true((select count(*) = 2 from public.appointments), 'adjacent appointment accepted');
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select public.assert_true((select count(*) = 0 from public.appointments), 'tenant B cannot read tenant A appointments');
do $$ begin
  update public.appointments set status = 'cancelled' where business_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if found then raise exception 'FAILED: cross-tenant appointment update accepted'; end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
update public.appointments set status = 'cancelled';
insert into public.appointments(business_id, service_id, customer_name, customer_phone, starts_at, ends_at)
select business_id, service_id, customer_name, customer_phone, starts_at, ends_at from public.appointments limit 1;
do $$ begin
  begin
    update public.appointments set status = 'scheduled' where status = 'cancelled';
    raise exception 'FAILED: cancelled appointment reopened';
  exception when raise_exception then if SQLERRM not like '%cannot be reopened%' then raise; end if; end;
end $$;
reset role;
set role anon;
do $$ begin
  begin perform * from public.appointments; raise exception 'FAILED: anonymous read accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'PASS: tenant isolation, anonymous denial, valid booking, duration, overlap, adjacency, opening hours, status and cancellation' as result;