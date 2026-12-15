-- Forward-only migration:
-- 1. Add trip_direction ('all' | 'one_way' | 'return', default 'all') to public.pricing_rules.
-- 2. Update list_pricing_configuration() and save_pricing_rule(...) (11-arg + 10-arg/9-arg wrappers)
--    to persist and return trip_direction without breaking existing callers.
-- 3. Update suggest_booking_quote_total, issue_booking_quote, calculate_booking_quote_preview,
--    and calculate_public_quote_previews to apply per-unit trip_direction precedence:
--    prefer rules matching the trip's direction ('return' or 'one_way') for each unit,
--    falling back to 'all' rules when no direction-specific rule exists for that unit,
--    while preserving included_km_per_day calculation and clear breakdown labels.

alter table public.pricing_rules
  add column if not exists trip_direction text not null default 'all';

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.pricing_rules'::regclass
       and conname = 'pricing_rules_trip_direction_check'
  ) then
    alter table public.pricing_rules
      add constraint pricing_rules_trip_direction_check
        check (trip_direction in ('all', 'one_way', 'return'));
  end if;
end $$;

create or replace function public.list_pricing_configuration()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_result jsonb;
begin
  if not exists (
    select 1 from public.profiles as p
    join public.user_roles as ur on ur.user_id = p.id and ur.revoked_at is null
    join public.roles as r on r.id = ur.role_id
     where p.id = (select auth.uid()) and p.account_status = 'active'
       and r.code in ('admin', 'super_admin')
  ) then
    raise exception 'An active Admin is required';
  end if;

  select coalesce(pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object(
      'id', pp.id,
      'code', pp.code,
      'name', pp.name,
      'service_type', pp.service_type,
      'currency', pg_catalog.btrim(pp.currency),
      'is_active', pp.is_active,
      'valid_from', pp.valid_from,
      'valid_until', pp.valid_until,
      'created_at', pp.created_at,
      'rules', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'id', pr.id,
          'package_id', pr.package_id,
          'category_id', pr.category_id,
          'category_name', vc.display_name,
          'rule_type', pr.rule_type,
          'unit', pr.unit,
          'amount', pr.amount,
          'included_km_per_day', coalesce(pr.included_km_per_day, 0),
          'trip_direction', coalesce(pr.trip_direction, 'all'),
          'min_quantity', pr.min_quantity,
          'max_quantity', pr.max_quantity,
          'is_active', pr.is_active,
          'created_at', pr.created_at
        ) order by pr.created_at desc, pr.id)
          from public.pricing_rules as pr
          left join public.vehicle_categories as vc on vc.id = pr.category_id
         where pr.package_id = pp.id
      ), '[]'::jsonb)
    ) order by pp.created_at desc
  ), '[]'::jsonb)
    into v_result
    from public.pricing_packages as pp;
  return v_result;
end;
$function$;

revoke all on function public.list_pricing_configuration()
  from public, anon, authenticated, service_role;
grant execute on function public.list_pricing_configuration()
  to authenticated;

-- 11-arg save_pricing_rule with trip_direction ('all' | 'one_way' | 'return')
create or replace function public.save_pricing_rule(
  p_rule_id uuid,
  p_package_id uuid,
  p_category_id uuid,
  p_rule_type text,
  p_unit text,
  p_amount numeric,
  p_min_quantity numeric,
  p_max_quantity numeric,
  p_is_active boolean,
  p_included_km_per_day numeric,
  p_trip_direction text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_rule_id uuid;
  v_included_km_per_day numeric(10, 2);
  v_trip_direction text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_trip_direction, 'all')));
begin
  if not exists (
    select 1 from public.profiles as p
    join public.user_roles as ur on ur.user_id = p.id and ur.revoked_at is null
    join public.roles as r on r.id = ur.role_id
     where p.id = v_actor and p.account_status = 'active'
       and r.code = 'super_admin'
  ) then
    raise exception 'An active Super Admin is required to modify pricing rules';
  end if;

  if pg_catalog.char_length(pg_catalog.btrim(p_rule_type)) not between 2 and 80
     or p_unit not in ('booking', 'leg', 'passenger', 'day', 'km')
     or p_amount is null or p_amount < 0
     or (p_included_km_per_day is not null and (p_included_km_per_day < 0 or p_included_km_per_day > 50000))
     or v_trip_direction not in ('all', 'one_way', 'return')
     or (p_min_quantity is not null and p_min_quantity < 0)
     or (p_max_quantity is not null and p_max_quantity < 0)
     or (p_min_quantity is not null and p_max_quantity is not null and p_max_quantity < p_min_quantity)
     or p_is_active is null
     or not exists (select 1 from public.pricing_packages as pp where pp.id = p_package_id)
     or (p_category_id is not null and not exists (
       select 1 from public.vehicle_categories as vc where vc.id = p_category_id
     ))
  then
    raise exception 'Pricing rule details are invalid';
  end if;

  v_included_km_per_day := case
    when p_unit = 'day' then pg_catalog.round(coalesce(p_included_km_per_day, 0), 2)
    else 0
  end;

  if p_rule_id is null then
    insert into public.pricing_rules (
      package_id, category_id, rule_type, unit, amount,
      included_km_per_day, trip_direction, min_quantity, max_quantity, is_active
    ) values (
      p_package_id, p_category_id, pg_catalog.btrim(p_rule_type), p_unit, p_amount,
      v_included_km_per_day, v_trip_direction, p_min_quantity, p_max_quantity, p_is_active
    ) returning id into v_rule_id;
  else
    update public.pricing_rules
       set package_id = p_package_id,
           category_id = p_category_id,
           rule_type = pg_catalog.btrim(p_rule_type),
           unit = p_unit,
           amount = p_amount,
           included_km_per_day = v_included_km_per_day,
           trip_direction = v_trip_direction,
           min_quantity = p_min_quantity,
           max_quantity = p_max_quantity,
           is_active = p_is_active
     where id = p_rule_id
     returning id into v_rule_id;
    if not found then
      raise exception 'Pricing rule is unavailable';
    end if;
  end if;
  return v_rule_id;
end;
$function$;

revoke all on function public.save_pricing_rule(
  uuid, uuid, uuid, text, text, numeric, numeric, numeric, boolean, numeric, text
) from public, anon, authenticated, service_role;
grant execute on function public.save_pricing_rule(
  uuid, uuid, uuid, text, text, numeric, numeric, numeric, boolean, numeric, text
) to authenticated;

-- Backwards-compatible 10-arg wrapper
create or replace function public.save_pricing_rule(
  p_rule_id uuid,
  p_package_id uuid,
  p_category_id uuid,
  p_rule_type text,
  p_unit text,
  p_amount numeric,
  p_min_quantity numeric,
  p_max_quantity numeric,
  p_is_active boolean,
  p_included_km_per_day numeric
)
returns uuid
language sql
security definer
set search_path = ''
as $function$
  select public.save_pricing_rule(
    p_rule_id, p_package_id, p_category_id, p_rule_type, p_unit,
    p_amount, p_min_quantity, p_max_quantity, p_is_active,
    p_included_km_per_day, 'all'::text
  );
$function$;

revoke all on function public.save_pricing_rule(
  uuid, uuid, uuid, text, text, numeric, numeric, numeric, boolean, numeric
) from public, anon, authenticated, service_role;
grant execute on function public.save_pricing_rule(
  uuid, uuid, uuid, text, text, numeric, numeric, numeric, boolean, numeric
) to authenticated;

-- Backwards-compatible 9-arg wrapper
create or replace function public.save_pricing_rule(
  p_rule_id uuid,
  p_package_id uuid,
  p_category_id uuid,
  p_rule_type text,
  p_unit text,
  p_amount numeric,
  p_min_quantity numeric,
  p_max_quantity numeric,
  p_is_active boolean
)
returns uuid
language sql
security definer
set search_path = ''
as $function$
  select public.save_pricing_rule(
    p_rule_id, p_package_id, p_category_id, p_rule_type, p_unit,
    p_amount, p_min_quantity, p_max_quantity, p_is_active,
    0::numeric, 'all'::text
  );
$function$;

revoke all on function public.save_pricing_rule(
  uuid, uuid, uuid, text, text, numeric, numeric, numeric, boolean
) from public, anon, authenticated, service_role;
grant execute on function public.save_pricing_rule(
  uuid, uuid, uuid, text, text, numeric, numeric, numeric, boolean
) to authenticated;

-- Update suggest_booking_quote_total to read bookings.trip_direction and apply per-unit precedence
create or replace function public.suggest_booking_quote_total(
  p_booking_id uuid,
  p_currency character
)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_booking public.bookings%rowtype;
  v_package_id uuid;
  v_total numeric(12, 2) := 0;
  v_quantity numeric(10, 2);
  v_days numeric(10, 2);
  v_km numeric(10, 2);
  v_trip_direction text;
  v_included_km_per_day numeric(10, 2) := 0;
  v_included_km numeric(10, 2) := 0;
  v_billable_km numeric(10, 2) := 0;
  v_legs integer;
  v_rule record;
  v_matched integer := 0;
begin
  if not exists (
    select 1
      from public.profiles as p
      join public.user_roles as ur on ur.user_id = p.id and ur.revoked_at is null
      join public.roles as r on r.id = ur.role_id
     where p.id = v_actor
       and p.account_status = 'active'
       and r.code in ('operator', 'admin', 'super_admin')
  ) then
    raise exception 'An active Operator or Admin is required';
  end if;
  if p_currency not in ('LKR', 'USD') then
    raise exception 'Quote currency is invalid';
  end if;

  select b.* into v_booking from public.bookings as b where b.id = p_booking_id;
  if not found or v_booking.booking_status not in ('pending', 'reviewing', 'quoted') then
    raise exception 'This booking cannot be quoted';
  end if;
  if not exists (
    select 1 from public.booking_legs as bl where bl.booking_id = p_booking_id
  ) or exists (
    select 1 from public.booking_legs as bl
     where bl.booking_id = p_booking_id and bl.planned_end_at is null
  ) then
    raise exception 'Enter the expected end time for every booking leg before issuing a quote';
  end if;
  if exists (
    select 1 from public.booking_legs as bl
     where bl.booking_id = p_booking_id
       and (not pg_catalog.isfinite(bl.pickup_at) or not pg_catalog.isfinite(bl.planned_end_at))
  ) then
    raise exception 'Every booking leg must have finite pickup and expected end times before issuing a quote';
  end if;

  v_trip_direction := case
    when v_booking.trip_direction = 'return' or v_booking.journey_type = 'return' then 'return'
    else 'one_way'
  end;

  select pg_catalog.count(*)::integer,
         greatest(
           coalesce(v_booking.days, 1::numeric),
           pg_catalog.ceil(
             pg_catalog.date_part('epoch', pg_catalog.max(bl.planned_end_at) - pg_catalog.min(bl.pickup_at))
             / 86400
           )
         )::numeric(10, 2),
         coalesce(pg_catalog.sum(bl.distance_km), 0)::numeric(10, 2)
    into v_legs, v_days, v_km
    from public.booking_legs as bl
   where bl.booking_id = p_booking_id;

  select pp.id
    into v_package_id
    from public.pricing_packages as pp
   where pp.service_type = v_booking.service_type
     and pg_catalog.btrim(pp.currency) = pg_catalog.btrim(p_currency)
     and pp.is_active
     and (pp.valid_from is null or pp.valid_from <= pg_catalog.now())
     and (pp.valid_until is null or pp.valid_until > pg_catalog.now())
     and exists (
       select 1
         from public.pricing_rules as pr
        where pr.package_id = pp.id
          and pr.is_active
          and coalesce(pr.trip_direction, 'all') in (v_trip_direction, 'all')
          and (pr.unit in ('booking', 'leg', 'passenger', 'day') or (pr.unit = 'km' and v_km > 0))
          and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
     )
   order by
     exists (
       select 1 from public.pricing_rules as pr2
        where pr2.package_id = pp.id
          and pr2.is_active
          and coalesce(pr2.trip_direction, 'all') in (v_trip_direction, 'all')
          and pr2.category_id = v_booking.requested_category_id
     ) desc,
     pp.valid_from desc nulls last,
     pp.created_at desc,
     pp.id
   limit 1;
  if v_package_id is null then
    return null;
  end if;

  select coalesce(pg_catalog.sum(coalesce(pr.included_km_per_day, 0)), 0)::numeric(10, 2)
    into v_included_km_per_day
    from public.pricing_rules as pr
   where pr.package_id = v_package_id
     and pr.is_active
     and pr.unit = 'day'
     and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
     and (pr.min_quantity is null or v_days >= pr.min_quantity)
     and (pr.max_quantity is null or v_days <= pr.max_quantity)
     and (
       coalesce(pr.trip_direction, 'all') = v_trip_direction
       or (
         coalesce(pr.trip_direction, 'all') = 'all'
         and not exists (
           select 1
             from public.pricing_rules as pr_dir
            where pr_dir.package_id = v_package_id
              and pr_dir.is_active
              and pr_dir.unit = 'day'
              and (pr_dir.category_id is null or pr_dir.category_id = v_booking.requested_category_id)
              and (pr_dir.min_quantity is null or v_days >= pr_dir.min_quantity)
              and (pr_dir.max_quantity is null or v_days <= pr_dir.max_quantity)
              and coalesce(pr_dir.trip_direction, 'all') = v_trip_direction
         )
       )
     );

  v_included_km := pg_catalog.round(v_days * v_included_km_per_day, 2);
  v_billable_km := greatest(0::numeric, coalesce(v_km, 0) - v_included_km)::numeric(10, 2);

  for v_rule in
    select pr.unit, pr.amount, pr.included_km_per_day,
           coalesce(pr.trip_direction, 'all') as trip_direction,
           pr.min_quantity, pr.max_quantity
      from public.pricing_rules as pr
     where pr.package_id = v_package_id
       and pr.is_active
       and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
       and (
         coalesce(pr.trip_direction, 'all') = v_trip_direction
         or (
           coalesce(pr.trip_direction, 'all') = 'all'
           and not exists (
             select 1
               from public.pricing_rules as pr_dir
              where pr_dir.package_id = v_package_id
                and pr_dir.is_active
                and pr_dir.unit = pr.unit
                and (pr_dir.category_id is null or pr_dir.category_id = v_booking.requested_category_id)
                and coalesce(pr_dir.trip_direction, 'all') = v_trip_direction
           )
         )
       )
  loop
    v_quantity := case v_rule.unit
      when 'booking' then 1
      when 'leg' then v_legs
      when 'passenger' then v_booking.passenger_count
      when 'day' then v_days
      when 'km' then case when v_billable_km > 0 then v_billable_km else null end
      else null
    end;
    if v_quantity is null then
      continue;
    end if;
    if (v_rule.min_quantity is not null and v_quantity < v_rule.min_quantity)
       or (v_rule.max_quantity is not null and v_quantity > v_rule.max_quantity)
    then
      continue;
    end if;
    v_total := v_total + pg_catalog.round(v_quantity * v_rule.amount, 2);
    v_matched := v_matched + 1;
  end loop;

  if v_matched = 0 then
    return null;
  end if;
  return v_total;
end;
$function$;

revoke all on function public.suggest_booking_quote_total(uuid, character)
  from public, anon, authenticated, service_role;
grant execute on function public.suggest_booking_quote_total(uuid, character)
  to authenticated;

-- Update issue_booking_quote to read bookings.trip_direction, apply per-unit precedence, and clear labels
create or replace function public.issue_booking_quote(
  p_booking_id uuid,
  p_currency character,
  p_expires_at timestamp with time zone
)
returns table (quote_id uuid, guest_token text, total numeric)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_booking public.bookings%rowtype;
  v_package_id uuid;
  v_quote_id uuid;
  v_token text;
  v_total numeric(12, 2) := 0;
  v_quantity numeric(10, 2);
  v_days numeric(10, 2);
  v_km numeric(10, 2);
  v_trip_direction text;
  v_included_km_per_day numeric(10, 2) := 0;
  v_included_km numeric(10, 2) := 0;
  v_billable_km numeric(10, 2) := 0;
  v_rule_included_km numeric(10, 2) := 0;
  v_description text;
  v_legs integer;
  v_rule record;
  v_revision integer;
begin
  if not exists (
    select 1
      from public.profiles as p
      join public.user_roles as ur on ur.user_id = p.id and ur.revoked_at is null
      join public.roles as r on r.id = ur.role_id
     where p.id = v_actor
       and p.account_status = 'active'
       and r.code in ('operator', 'admin', 'super_admin')
  ) then
    raise exception 'An active Operator or Admin is required';
  end if;
  select b.* into v_booking
    from public.bookings as b
   where b.id = p_booking_id
   for update;
  if not found or v_booking.booking_status not in ('pending', 'reviewing', 'quoted') then
    raise exception 'This booking cannot be quoted';
  end if;
  if p_currency is null or p_currency not in ('LKR', 'USD')
     or p_expires_at is null
     or p_expires_at <= pg_catalog.clock_timestamp()
     or p_expires_at > pg_catalog.clock_timestamp() + interval '30 days'
  then
    raise exception 'Quote currency or expiry is invalid';
  end if;
  if v_booking.requested_currency <> p_currency then
    raise exception 'Quote currency must match the customer request';
  end if;
  if not exists (
    select 1 from public.booking_legs as bl where bl.booking_id = p_booking_id
  ) or exists (
    select 1 from public.booking_legs as bl
     where bl.booking_id = p_booking_id and bl.planned_end_at is null
  ) then
    raise exception 'Enter the expected end time for every booking leg before issuing a quote';
  end if;
  if exists (
    select 1 from public.booking_legs as bl
     where bl.booking_id = p_booking_id
       and (not pg_catalog.isfinite(bl.pickup_at) or not pg_catalog.isfinite(bl.planned_end_at))
  ) then
    raise exception 'Every booking leg must have finite pickup and expected end times before issuing a quote';
  end if;

  v_trip_direction := case
    when v_booking.trip_direction = 'return' or v_booking.journey_type = 'return' then 'return'
    else 'one_way'
  end;

  if v_booking.booking_status in ('pending', 'quoted') then
    update public.bookings
       set booking_status = 'reviewing'
     where id = p_booking_id;
  end if;
  update public.booking_quotes
     set quote_status = 'superseded'
   where booking_id = p_booking_id
     and quote_status = 'sent';

  select pg_catalog.count(*)::integer,
         greatest(
           coalesce(v_booking.days, 1::numeric),
           pg_catalog.ceil(
             pg_catalog.date_part('epoch', pg_catalog.max(bl.planned_end_at) - pg_catalog.min(bl.pickup_at))
             / 86400
           )
         )::numeric(10, 2),
         coalesce(pg_catalog.sum(bl.distance_km), 0)::numeric(10, 2)
    into v_legs, v_days, v_km
    from public.booking_legs as bl
   where bl.booking_id = p_booking_id;

  select pp.id
    into v_package_id
    from public.pricing_packages as pp
   where pp.service_type = v_booking.service_type
     and pg_catalog.btrim(pp.currency) = pg_catalog.btrim(p_currency)
     and pp.is_active
     and (pp.valid_from is null or pp.valid_from <= pg_catalog.now())
     and (pp.valid_until is null or pp.valid_until > pg_catalog.now())
     and exists (
       select 1
         from public.pricing_rules as pr
        where pr.package_id = pp.id
          and pr.is_active
          and coalesce(pr.trip_direction, 'all') in (v_trip_direction, 'all')
          and (pr.unit in ('booking', 'leg', 'passenger', 'day') or (pr.unit = 'km' and v_km > 0))
          and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
     )
   order by
     exists (
       select 1 from public.pricing_rules as pr2
        where pr2.package_id = pp.id
          and pr2.is_active
          and coalesce(pr2.trip_direction, 'all') in (v_trip_direction, 'all')
          and pr2.category_id = v_booking.requested_category_id
     ) desc,
     pp.valid_from desc nulls last,
     pp.created_at desc,
     pp.id
   limit 1;
  if v_package_id is null then
    raise exception 'No active pricing package is configured for this service and currency';
  end if;

  select coalesce(pg_catalog.sum(coalesce(pr.included_km_per_day, 0)), 0)::numeric(10, 2)
    into v_included_km_per_day
    from public.pricing_rules as pr
   where pr.package_id = v_package_id
     and pr.is_active
     and pr.unit = 'day'
     and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
     and (pr.min_quantity is null or v_days >= pr.min_quantity)
     and (pr.max_quantity is null or v_days <= pr.max_quantity)
     and (
       coalesce(pr.trip_direction, 'all') = v_trip_direction
       or (
         coalesce(pr.trip_direction, 'all') = 'all'
         and not exists (
           select 1
             from public.pricing_rules as pr_dir
            where pr_dir.package_id = v_package_id
              and pr_dir.is_active
              and pr_dir.unit = 'day'
              and (pr_dir.category_id is null or pr_dir.category_id = v_booking.requested_category_id)
              and (pr_dir.min_quantity is null or v_days >= pr_dir.min_quantity)
              and (pr_dir.max_quantity is null or v_days <= pr_dir.max_quantity)
              and coalesce(pr_dir.trip_direction, 'all') = v_trip_direction
         )
       )
     );

  v_included_km := pg_catalog.round(v_days * v_included_km_per_day, 2);
  v_billable_km := greatest(0::numeric, coalesce(v_km, 0) - v_included_km)::numeric(10, 2);

  select coalesce(pg_catalog.max(q.revision), 0) + 1
    into v_revision
    from public.booking_quotes as q
   where q.booking_id = p_booking_id;

  v_token := case when v_booking.customer_user_id is null
    then pg_catalog.encode(extensions.gen_random_bytes(32), 'hex')
    else null end;

  insert into public.booking_quotes (
    booking_id, revision, currency, total, quote_status, issued_by,
    acceptance_token_hash, token_expires_at, quote_source
  )
  values (
    p_booking_id, v_revision, p_currency, 0, 'draft', v_actor,
    case when v_token is null then null
         else extensions.digest(pg_catalog.convert_to(v_token, 'UTF8'), 'sha256') end,
    case when v_token is null then null else p_expires_at end,
    'pricing_rules'
  )
  returning id into v_quote_id;

  for v_rule in
    select pr.id, pr.rule_type, pr.unit, pr.amount,
           coalesce(pr.included_km_per_day, 0) as included_km_per_day,
           coalesce(pr.trip_direction, 'all') as trip_direction,
           pr.min_quantity, pr.max_quantity
      from public.pricing_rules as pr
     where pr.package_id = v_package_id
       and pr.is_active
       and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
       and (
         coalesce(pr.trip_direction, 'all') = v_trip_direction
         or (
           coalesce(pr.trip_direction, 'all') = 'all'
           and not exists (
             select 1
               from public.pricing_rules as pr_dir
              where pr_dir.package_id = v_package_id
                and pr_dir.is_active
                and pr_dir.unit = pr.unit
                and (pr_dir.category_id is null or pr_dir.category_id = v_booking.requested_category_id)
                and coalesce(pr_dir.trip_direction, 'all') = v_trip_direction
           )
         )
       )
     order by
       case pr.unit
         when 'booking' then 1
         when 'day' then 2
         when 'km' then 3
         when 'leg' then 4
         when 'passenger' then 5
         else 6
       end,
       pr.id
  loop
    v_quantity := case v_rule.unit
      when 'booking' then 1
      when 'leg' then v_legs
      when 'passenger' then v_booking.passenger_count
      when 'day' then v_days
      when 'km' then case when v_billable_km > 0 then v_billable_km else null end
      else null
    end;
    if v_quantity is null then
      continue;
    end if;
    if (v_rule.min_quantity is not null and v_quantity < v_rule.min_quantity)
       or (v_rule.max_quantity is not null and v_quantity > v_rule.max_quantity)
    then
      continue;
    end if;

    if v_rule.unit = 'day' and v_rule.included_km_per_day > 0 then
      v_rule_included_km := pg_catalog.round(v_quantity * v_rule.included_km_per_day, 2);
      v_description := v_rule.rule_type || ' — '
        || pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
        || case when v_quantity = 1 then ' day (' else ' days (' end
        || pg_catalog.rtrim(pg_catalog.to_char(v_rule_included_km, 'FM9999999990.99'), '.')
        || ' km included)'
        || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
    elsif v_rule.unit = 'km' and v_included_km > 0 then
      v_description := v_rule.rule_type || ' — Extra '
        || pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
        || ' km × '
        || pg_catalog.rtrim(pg_catalog.to_char(v_rule.amount, 'FM9999999990.99'), '.')
        || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
    elsif v_rule.unit = 'km' and v_rule.trip_direction = 'return' then
      v_description := v_rule.rule_type || ' — Return Rate: '
        || pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
        || ' km × '
        || pg_catalog.rtrim(pg_catalog.to_char(v_rule.amount, 'FM9999999990.99'), '.');
    else
      v_description := v_rule.rule_type || ' (' || v_rule.unit || ')'
        || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
    end if;

    insert into public.booking_quote_lines (
      quote_id, pricing_rule_id, description, quantity, unit_amount, line_total
    )
    values (
      v_quote_id, v_rule.id, v_description,
      v_quantity, v_rule.amount, pg_catalog.round(v_quantity * v_rule.amount, 2)
    );
    v_total := v_total + pg_catalog.round(v_quantity * v_rule.amount, 2);
  end loop;

  if not exists (
    select 1 from public.booking_quote_lines as ql where ql.quote_id = v_quote_id
  ) then
    raise exception 'No applicable pricing rules are configured for this booking';
  end if;

  update public.booking_quotes
     set total = v_total, quote_status = 'sent', issued_at = pg_catalog.clock_timestamp(),
         expires_at = p_expires_at
   where id = v_quote_id;
  update public.bookings
     set booking_status = 'quoted'
   where id = p_booking_id;

  return query select v_quote_id, v_token, v_total;
end;
$function$;

revoke all on function public.issue_booking_quote(uuid, character, timestamp with time zone)
  from public, anon, authenticated, service_role;
grant execute on function public.issue_booking_quote(uuid, character, timestamp with time zone)
  to authenticated;

-- 8-arg calculate_booking_quote_preview with p_trip_direction (no default on 8th arg to prevent overload ambiguity)
create or replace function public.calculate_booking_quote_preview(
  p_service_type text,
  p_category_id uuid,
  p_currency text,
  p_days numeric,
  p_passengers integer,
  p_legs integer,
  p_km numeric,
  p_trip_direction text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_service_type text := case pg_catalog.lower(pg_catalog.btrim(coalesce(p_service_type, '')))
    when 'airport_pickup' then 'airport_transfer'
    when 'airport_drop' then 'airport_transfer'
    when 'airport_transfer' then 'airport_transfer'
    when 'point_to_point' then 'vehicle_hire'
    when 'vehicle_hire' then 'vehicle_hire'
    when 'day_trip' then 'day_trip'
    when 'chauffeur_tour' then 'round_tour'
    when 'round_tour' then 'round_tour'
    when 'custom' then 'custom'
    else ''
  end;
  v_currency text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_currency, 'LKR')));
  v_days numeric(10, 2) := greatest(1::numeric, coalesce(p_days, 1));
  v_passengers integer := greatest(1, coalesce(p_passengers, 1));
  v_legs integer := greatest(1, coalesce(p_legs, 1));
  v_km numeric(10, 2) := greatest(0::numeric, coalesce(p_km, 0));
  v_trip_direction text := case
    when pg_catalog.lower(pg_catalog.btrim(coalesce(p_trip_direction, 'one_way'))) = 'return' then 'return'
    else 'one_way'
  end;
  v_included_km_per_day numeric(10, 2) := 0;
  v_included_km numeric(10, 2) := 0;
  v_billable_km numeric(10, 2) := 0;
  v_rule_included_km numeric(10, 2) := 0;
  v_breakdown_label text;
  v_package record;
  v_rule record;
  v_quantity numeric(10, 2);
  v_line_total numeric(12, 2);
  v_total numeric(12, 2) := 0;
  v_lines jsonb := '[]'::jsonb;
  v_matched integer := 0;
begin
  if not exists (
    select 1
      from public.profiles as p
      join public.user_roles as ur on ur.user_id = p.id and ur.revoked_at is null
      join public.roles as r on r.id = ur.role_id
     where p.id = v_actor
       and p.account_status = 'active'
       and r.code in ('admin', 'super_admin')
  ) then
    raise exception 'An active Admin is required';
  end if;

  if v_service_type = '' or v_currency not in ('LKR', 'USD') then
    raise exception 'Preview parameters are invalid';
  end if;

  select pp.id, pp.code, pp.name, pp.service_type, pg_catalog.btrim(pp.currency) as currency
    into v_package
    from public.pricing_packages as pp
   where pp.service_type = v_service_type
     and pg_catalog.btrim(pp.currency) = v_currency
     and pp.is_active
     and (pp.valid_from is null or pp.valid_from <= pg_catalog.now())
     and (pp.valid_until is null or pp.valid_until > pg_catalog.now())
     and exists (
       select 1
         from public.pricing_rules as pr
        where pr.package_id = pp.id
          and pr.is_active
          and coalesce(pr.trip_direction, 'all') in (v_trip_direction, 'all')
          and (pr.category_id is null or p_category_id is null or pr.category_id = p_category_id)
     )
   order by
     (p_category_id is not null and exists (
       select 1 from public.pricing_rules as pr2
        where pr2.package_id = pp.id
          and pr2.is_active
          and coalesce(pr2.trip_direction, 'all') in (v_trip_direction, 'all')
          and pr2.category_id = p_category_id
     )) desc,
     pp.valid_from desc nulls last,
     pp.created_at desc,
     pp.id
   limit 1;

  if not found then
    return pg_catalog.jsonb_build_object(
      'matched', false,
      'currency', v_currency,
      'total', null,
      'package', null,
      'inputs', pg_catalog.jsonb_build_object(
        'service_type', v_service_type,
        'category_id', p_category_id,
        'trip_direction', v_trip_direction,
        'days', v_days,
        'passengers', v_passengers,
        'legs', v_legs,
        'km', v_km,
        'included_km', 0,
        'billable_km', v_km
      ),
      'lines', '[]'::jsonb,
      'message', 'No active pricing package/rule matches this service, vehicle category, and currency. Manual quotation pricing can still be entered in Bookings.'
    );
  end if;

  select coalesce(pg_catalog.sum(coalesce(pr.included_km_per_day, 0)), 0)::numeric(10, 2)
    into v_included_km_per_day
    from public.pricing_rules as pr
   where pr.package_id = v_package.id
     and pr.is_active
     and pr.unit = 'day'
     and (pr.category_id is null or (p_category_id is not null and pr.category_id = p_category_id))
     and (pr.min_quantity is null or v_days >= pr.min_quantity)
     and (pr.max_quantity is null or v_days <= pr.max_quantity)
     and (
       coalesce(pr.trip_direction, 'all') = v_trip_direction
       or (
         coalesce(pr.trip_direction, 'all') = 'all'
         and not exists (
           select 1
             from public.pricing_rules as pr_dir
            where pr_dir.package_id = v_package.id
              and pr_dir.is_active
              and pr_dir.unit = 'day'
              and (pr_dir.category_id is null or (p_category_id is not null and pr_dir.category_id = p_category_id))
              and (pr_dir.min_quantity is null or v_days >= pr_dir.min_quantity)
              and (pr_dir.max_quantity is null or v_days <= pr_dir.max_quantity)
              and coalesce(pr_dir.trip_direction, 'all') = v_trip_direction
         )
       )
     );

  v_included_km := pg_catalog.round(v_days * v_included_km_per_day, 2);
  v_billable_km := greatest(0::numeric, coalesce(v_km, 0) - v_included_km)::numeric(10, 2);

  for v_rule in
    select pr.id, pr.rule_type, pr.unit, pr.amount,
           coalesce(pr.included_km_per_day, 0) as included_km_per_day,
           coalesce(pr.trip_direction, 'all') as trip_direction,
           pr.min_quantity, pr.max_quantity,
           pr.category_id, vc.display_name as category_name
      from public.pricing_rules as pr
      left join public.vehicle_categories as vc on vc.id = pr.category_id
     where pr.package_id = v_package.id
       and pr.is_active
       and (pr.category_id is null or (p_category_id is not null and pr.category_id = p_category_id))
       and (
         coalesce(pr.trip_direction, 'all') = v_trip_direction
         or (
           coalesce(pr.trip_direction, 'all') = 'all'
           and not exists (
             select 1
               from public.pricing_rules as pr_dir
              where pr_dir.package_id = v_package.id
                and pr_dir.is_active
                and pr_dir.unit = pr.unit
                and (pr_dir.category_id is null or (p_category_id is not null and pr_dir.category_id = p_category_id))
                and coalesce(pr_dir.trip_direction, 'all') = v_trip_direction
           )
         )
       )
     order by
       case pr.unit
         when 'booking' then 1
         when 'day' then 2
         when 'km' then 3
         when 'leg' then 4
         when 'passenger' then 5
         else 6
       end,
       pr.created_at desc,
       pr.id
  loop
    v_quantity := case v_rule.unit
      when 'booking' then 1
      when 'leg' then v_legs
      when 'passenger' then v_passengers
      when 'day' then v_days
      when 'km' then case when v_billable_km > 0 then v_billable_km else null end
      else null
    end;

    if v_quantity is null then
      continue;
    end if;

    if (v_rule.min_quantity is not null and v_quantity < v_rule.min_quantity)
       or (v_rule.max_quantity is not null and v_quantity > v_rule.max_quantity)
    then
      continue;
    end if;

    v_line_total := pg_catalog.round(v_quantity * v_rule.amount, 2);
    v_total := v_total + v_line_total;
    v_matched := v_matched + 1;

    if v_rule.unit = 'day' and v_rule.included_km_per_day > 0 then
      v_rule_included_km := pg_catalog.round(v_quantity * v_rule.included_km_per_day, 2);
      v_breakdown_label := pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
        || case when v_quantity = 1 then ' day (' else ' days (' end
        || pg_catalog.rtrim(pg_catalog.to_char(v_rule_included_km, 'FM9999999990.99'), '.')
        || ' km included)'
        || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
    elsif v_rule.unit = 'km' and v_included_km > 0 then
      v_rule_included_km := 0;
      v_breakdown_label := 'Extra '
        || pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
        || ' km × '
        || pg_catalog.rtrim(pg_catalog.to_char(v_rule.amount, 'FM9999999990.99'), '.')
        || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
    elsif v_rule.unit = 'km' and v_rule.trip_direction = 'return' then
      v_rule_included_km := 0;
      v_breakdown_label := 'Return Rate: '
        || pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
        || ' km × '
        || pg_catalog.rtrim(pg_catalog.to_char(v_rule.amount, 'FM9999999990.99'), '.');
    else
      v_rule_included_km := 0;
      v_breakdown_label := pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
        || ' × '
        || pg_catalog.rtrim(pg_catalog.to_char(v_rule.amount, 'FM9999999990.99'), '.')
        || ' / ' || v_rule.unit
        || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
    end if;

    v_lines := v_lines || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'rule_id', v_rule.id,
        'rule_type', v_rule.rule_type,
        'unit', v_rule.unit,
        'trip_direction', v_rule.trip_direction,
        'category_id', v_rule.category_id,
        'category_name', coalesce(v_rule.category_name, 'All Categories'),
        'quantity', v_quantity,
        'unit_amount', v_rule.amount,
        'included_km_per_day', case when v_rule.unit = 'day' then v_rule.included_km_per_day else 0 end,
        'included_km', v_rule_included_km,
        'breakdown_label', v_breakdown_label,
        'line_total', v_line_total
      )
    );
  end loop;

  if v_matched = 0 then
    return pg_catalog.jsonb_build_object(
      'matched', false,
      'currency', v_currency,
      'total', null,
      'package', pg_catalog.jsonb_build_object(
        'id', v_package.id,
        'code', v_package.code,
        'name', v_package.name,
        'service_type', v_package.service_type,
        'currency', v_package.currency
      ),
      'inputs', pg_catalog.jsonb_build_object(
        'service_type', v_service_type,
        'category_id', p_category_id,
        'trip_direction', v_trip_direction,
        'days', v_days,
        'passengers', v_passengers,
        'legs', v_legs,
        'km', v_km,
        'included_km', v_included_km,
        'billable_km', v_billable_km
      ),
      'lines', '[]'::jsonb,
      'message', 'Package "' || v_package.name || '" is active, but none of its rules matched the selected vehicle category or quantity bounds.'
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'matched', true,
    'currency', v_currency,
    'total', v_total,
    'package', pg_catalog.jsonb_build_object(
      'id', v_package.id,
      'code', v_package.code,
      'name', v_package.name,
      'service_type', v_package.service_type,
      'currency', v_package.currency
    ),
    'inputs', pg_catalog.jsonb_build_object(
      'service_type', v_service_type,
      'category_id', p_category_id,
      'trip_direction', v_trip_direction,
      'days', v_days,
      'passengers', v_passengers,
      'legs', v_legs,
      'km', v_km,
      'included_km', v_included_km,
      'billable_km', v_billable_km
    ),
    'lines', v_lines,
    'message', 'Calculated from ' || v_matched || ' active rule(s) in package "' || v_package.name || '".'
  );
end;
$function$;

revoke all on function public.calculate_booking_quote_preview(text, uuid, text, numeric, integer, integer, numeric, text)
  from public, anon, authenticated, service_role;
grant execute on function public.calculate_booking_quote_preview(text, uuid, text, numeric, integer, integer, numeric, text)
  to authenticated;

-- Backwards-compatible 7-arg calculate_booking_quote_preview wrapper
create or replace function public.calculate_booking_quote_preview(
  p_service_type text,
  p_category_id uuid default null,
  p_currency text default 'LKR',
  p_days numeric default 1,
  p_passengers integer default 1,
  p_legs integer default 1,
  p_km numeric default 0
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select public.calculate_booking_quote_preview(
    p_service_type, p_category_id, p_currency, p_days, p_passengers, p_legs, p_km, 'one_way'::text
  );
$function$;

revoke all on function public.calculate_booking_quote_preview(text, uuid, text, numeric, integer, integer, numeric)
  from public, anon, authenticated, service_role;
grant execute on function public.calculate_booking_quote_preview(text, uuid, text, numeric, integer, integer, numeric)
  to authenticated;

-- 7-arg calculate_public_quote_previews with p_trip_direction (no default on 7th arg to prevent overload ambiguity)
create or replace function public.calculate_public_quote_previews(
  p_service_type text,
  p_currency text,
  p_days numeric,
  p_passengers integer,
  p_legs integer,
  p_km numeric,
  p_trip_direction text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_service_type text := case pg_catalog.lower(pg_catalog.btrim(coalesce(p_service_type, '')))
    when 'airport_pickup' then 'airport_transfer'
    when 'airport_drop' then 'airport_transfer'
    when 'airport_transfer' then 'airport_transfer'
    when 'point_to_point' then 'vehicle_hire'
    when 'vehicle_hire' then 'vehicle_hire'
    when 'day_trip' then 'day_trip'
    when 'chauffeur_tour' then 'round_tour'
    when 'round_tour' then 'round_tour'
    when 'custom' then 'custom'
    else ''
  end;
  v_currency text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_currency, 'LKR')));
  v_days numeric(10, 2) := greatest(1::numeric, least(365::numeric, coalesce(p_days, 1)));
  v_passengers integer := greatest(1, least(50, coalesce(p_passengers, 1)));
  v_legs integer := greatest(1, least(20, coalesce(p_legs, 1)));
  v_km numeric(10, 2) := greatest(0::numeric, least(50000::numeric, coalesce(p_km, 0)));
  v_trip_direction text := case
    when pg_catalog.lower(pg_catalog.btrim(coalesce(p_trip_direction, 'one_way'))) = 'return' then 'return'
    else 'one_way'
  end;
  v_category record;
  v_package_id uuid;
  v_rule record;
  v_quantity numeric(10, 2);
  v_included_km_per_day numeric(10, 2);
  v_included_km numeric(10, 2);
  v_billable_km numeric(10, 2);
  v_rule_included_km numeric(10, 2);
  v_line_label text;
  v_breakdown_label text;
  v_line_total numeric(12, 2);
  v_total numeric(12, 2);
  v_base_total numeric(12, 2);
  v_km_total numeric(12, 2);
  v_day_total numeric(12, 2);
  v_other_total numeric(12, 2);
  v_matched integer;
  v_lines jsonb;
  v_result jsonb := '{}'::jsonb;
begin
  if v_service_type = '' or v_currency not in ('LKR', 'USD') then
    raise exception 'Preview parameters are invalid';
  end if;

  for v_category in
    select vc.id, vc.code, vc.display_name
      from public.vehicle_categories as vc
     where vc.is_active
     order by vc.max_passengers asc, vc.display_name asc
  loop
    v_package_id := null;
    v_total := 0;
    v_base_total := 0;
    v_km_total := 0;
    v_day_total := 0;
    v_other_total := 0;
    v_included_km_per_day := 0;
    v_included_km := 0;
    v_billable_km := v_km;
    v_matched := 0;
    v_lines := '[]'::jsonb;

    select pp.id
      into v_package_id
      from public.pricing_packages as pp
     where pp.service_type = v_service_type
       and pg_catalog.btrim(pp.currency) = v_currency
       and pp.is_active
       and (pp.valid_from is null or pp.valid_from <= pg_catalog.now())
       and (pp.valid_until is null or pp.valid_until > pg_catalog.now())
       and exists (
         select 1
           from public.pricing_rules as pr
          where pr.package_id = pp.id
            and pr.is_active
            and coalesce(pr.trip_direction, 'all') in (v_trip_direction, 'all')
            and (pr.category_id is null or pr.category_id = v_category.id)
       )
     order by
       exists (
         select 1 from public.pricing_rules as pr2
          where pr2.package_id = pp.id
            and pr2.is_active
            and coalesce(pr2.trip_direction, 'all') in (v_trip_direction, 'all')
            and pr2.category_id = v_category.id
       ) desc,
       pp.valid_from desc nulls last,
       pp.created_at desc,
       pp.id
     limit 1;

    if v_package_id is not null then
      select coalesce(pg_catalog.sum(coalesce(pr.included_km_per_day, 0)), 0)::numeric(10, 2)
        into v_included_km_per_day
        from public.pricing_rules as pr
       where pr.package_id = v_package_id
         and pr.is_active
         and pr.unit = 'day'
         and (pr.category_id is null or pr.category_id = v_category.id)
         and (pr.min_quantity is null or v_days >= pr.min_quantity)
         and (pr.max_quantity is null or v_days <= pr.max_quantity)
         and (
           coalesce(pr.trip_direction, 'all') = v_trip_direction
           or (
             coalesce(pr.trip_direction, 'all') = 'all'
             and not exists (
               select 1
                 from public.pricing_rules as pr_dir
                where pr_dir.package_id = v_package_id
                  and pr_dir.is_active
                  and pr_dir.unit = 'day'
                  and (pr_dir.category_id is null or pr_dir.category_id = v_category.id)
                  and (pr_dir.min_quantity is null or v_days >= pr_dir.min_quantity)
                  and (pr_dir.max_quantity is null or v_days <= pr_dir.max_quantity)
                  and coalesce(pr_dir.trip_direction, 'all') = v_trip_direction
             )
           )
         );

      v_included_km := pg_catalog.round(v_days * v_included_km_per_day, 2);
      v_billable_km := greatest(0::numeric, coalesce(v_km, 0) - v_included_km)::numeric(10, 2);

      for v_rule in
        select pr.rule_type, pr.unit, pr.amount,
               coalesce(pr.included_km_per_day, 0) as included_km_per_day,
               coalesce(pr.trip_direction, 'all') as trip_direction,
               pr.min_quantity, pr.max_quantity
          from public.pricing_rules as pr
         where pr.package_id = v_package_id
           and pr.is_active
           and (pr.category_id is null or pr.category_id = v_category.id)
           and (
             coalesce(pr.trip_direction, 'all') = v_trip_direction
             or (
               coalesce(pr.trip_direction, 'all') = 'all'
               and not exists (
                 select 1
                   from public.pricing_rules as pr_dir
                  where pr_dir.package_id = v_package_id
                    and pr_dir.is_active
                    and pr_dir.unit = pr.unit
                    and (pr_dir.category_id is null or pr_dir.category_id = v_category.id)
                    and coalesce(pr_dir.trip_direction, 'all') = v_trip_direction
               )
             )
           )
         order by
           case pr.unit
             when 'booking' then 1
             when 'day' then 2
             when 'km' then 3
             when 'leg' then 4
             when 'passenger' then 5
             else 6
           end,
           pr.created_at desc,
           pr.id
      loop
        v_quantity := case v_rule.unit
          when 'booking' then 1
          when 'leg' then v_legs
          when 'passenger' then v_passengers
          when 'day' then v_days
          when 'km' then case when v_billable_km > 0 then v_billable_km else null end
          else null
        end;

        if v_quantity is null then
          continue;
        end if;

        if (v_rule.min_quantity is not null and v_quantity < v_rule.min_quantity)
           or (v_rule.max_quantity is not null and v_quantity > v_rule.max_quantity)
        then
          continue;
        end if;

        v_line_total := pg_catalog.round(v_quantity * v_rule.amount, 2);
        v_total := v_total + v_line_total;
        v_matched := v_matched + 1;

        if v_rule.unit = 'booking' then
          v_base_total := v_base_total + v_line_total;
        elsif v_rule.unit = 'km' then
          v_km_total := v_km_total + v_line_total;
        elsif v_rule.unit = 'day' then
          v_day_total := v_day_total + v_line_total;
        else
          v_other_total := v_other_total + v_line_total;
        end if;

        if v_rule.unit = 'day' and v_rule.included_km_per_day > 0 then
          v_rule_included_km := pg_catalog.round(v_quantity * v_rule.included_km_per_day, 2);
          v_breakdown_label := pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
            || case when v_quantity = 1 then ' day (' else ' days (' end
            || pg_catalog.rtrim(pg_catalog.to_char(v_rule_included_km, 'FM9999999990.99'), '.')
            || ' km included)'
            || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
          v_line_label := v_rule.rule_type || ' — ' || v_breakdown_label;
        elsif v_rule.unit = 'km' and v_included_km > 0 then
          v_rule_included_km := 0;
          v_breakdown_label := 'Extra '
            || pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
            || ' km × '
            || pg_catalog.rtrim(pg_catalog.to_char(v_rule.amount, 'FM9999999990.99'), '.')
            || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
          v_line_label := v_rule.rule_type || ' — Extra '
            || pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
            || ' km'
            || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
        elsif v_rule.unit = 'km' and v_rule.trip_direction = 'return' then
          v_rule_included_km := 0;
          v_breakdown_label := 'Return Rate: '
            || pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
            || ' km × '
            || pg_catalog.rtrim(pg_catalog.to_char(v_rule.amount, 'FM9999999990.99'), '.');
          v_line_label := v_rule.rule_type || ' — Return Rate';
        else
          v_rule_included_km := 0;
          v_breakdown_label := pg_catalog.rtrim(pg_catalog.to_char(v_quantity, 'FM9999999990.99'), '.')
            || ' × '
            || pg_catalog.rtrim(pg_catalog.to_char(v_rule.amount, 'FM9999999990.99'), '.')
            || ' / ' || v_rule.unit
            || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
          v_line_label := v_rule.rule_type
            || case when v_rule.trip_direction = 'return' then ' (Return)' else '' end;
        end if;

        v_lines := v_lines || pg_catalog.jsonb_build_array(
          pg_catalog.jsonb_build_object(
            'label', v_line_label,
            'unit', v_rule.unit,
            'trip_direction', v_rule.trip_direction,
            'quantity', v_quantity,
            'unit_amount', v_rule.amount,
            'included_km_per_day', case when v_rule.unit = 'day' then v_rule.included_km_per_day else 0 end,
            'included_km', v_rule_included_km,
            'breakdown_label', v_breakdown_label,
            'line_total', v_line_total
          )
        );
      end loop;
    end if;

    v_result := v_result || pg_catalog.jsonb_build_object(
      v_category.id::text,
      pg_catalog.jsonb_build_object(
        'category_id', v_category.id,
        'category_code', v_category.code,
        'matched', v_matched > 0,
        'currency', v_currency,
        'trip_direction', v_trip_direction,
        'total', case when v_matched > 0 then v_total else null end,
        'breakdown', pg_catalog.jsonb_build_object(
          'base', v_base_total,
          'km', v_km_total,
          'day', v_day_total,
          'other', v_other_total,
          'included_km', v_included_km,
          'billable_km', v_billable_km
        ),
        'lines', v_lines
      )
    );
  end loop;

  return v_result;
end;
$function$;

revoke all on function public.calculate_public_quote_previews(text, text, numeric, integer, integer, numeric, text)
  from public, anon, authenticated, service_role;
grant execute on function public.calculate_public_quote_previews(text, text, numeric, integer, integer, numeric, text)
  to anon, authenticated, service_role;

-- Backwards-compatible 6-arg calculate_public_quote_previews wrapper
create or replace function public.calculate_public_quote_previews(
  p_service_type text,
  p_currency text default 'LKR',
  p_days numeric default 1,
  p_passengers integer default 1,
  p_legs integer default 1,
  p_km numeric default 0
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select public.calculate_public_quote_previews(
    p_service_type, p_currency, p_days, p_passengers, p_legs, p_km, 'one_way'::text
  );
$function$;

revoke all on function public.calculate_public_quote_previews(text, text, numeric, integer, integer, numeric)
  from public, anon, authenticated, service_role;
grant execute on function public.calculate_public_quote_previews(text, text, numeric, integer, integer, numeric)
  to anon, authenticated, service_role;
