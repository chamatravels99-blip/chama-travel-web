-- Forward-only migration:
-- 1. Add distance_km to public.booking_legs and days / estimated_duration / estimated_quote_total to public.bookings.
-- 2. Update public.create_booking (preserving 12-arg signature) to persist distance_km and route quote metadata.
-- 3. Update public.list_operations_bookings() to expose distance_km and booking route metadata.
-- 4. Update public.suggest_booking_quote_total & public.issue_booking_quote to include km rules when distance_km > 0.
-- 5. Enhance public.calculate_booking_quote_preview with service-type alias support & category-specific package priority.
-- 6. Add public.calculate_public_quote_previews(...) for public booking wizard live pricing without exposing internal admin data.

alter table public.booking_legs
  add column if not exists distance_km numeric(10, 2);

alter table public.bookings
  add column if not exists days numeric(10, 2) default 1,
  add column if not exists estimated_duration text,
  add column if not exists estimated_quote_total numeric(12, 2);

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.booking_legs'::regclass
       and conname = 'booking_legs_distance_km_nonnegative'
  ) then
    alter table public.booking_legs
      add constraint booking_legs_distance_km_nonnegative
        check (distance_km is null or distance_km >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.bookings'::regclass
       and conname = 'bookings_days_positive'
  ) then
    alter table public.bookings
      add constraint bookings_days_positive
        check (days is null or days >= 1);
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.bookings'::regclass
       and conname = 'bookings_estimated_quote_total_nonnegative'
  ) then
    alter table public.bookings
      add constraint bookings_estimated_quote_total_nonnegative
        check (estimated_quote_total is null or estimated_quote_total >= 0);
  end if;
end $$;

-- Update create_booking while keeping its exact 12-argument signature
create or replace function public.create_booking(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_service_type text,
  p_journey_type text,
  p_category_code text,
  p_passenger_count smallint,
  p_luggage_count smallint,
  p_customer_notes text,
  p_requested_currency character,
  p_idempotency_key text,
  p_legs jsonb
)
returns table (booking_id uuid, booking_ref text)
language plpgsql
security definer
set search_path = ''
as $function$
#variable_conflict use_column
declare
  v_user_id uuid := (select auth.uid());
  v_is_admin boolean := private.is_active_admin();
  v_category_code text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_category_code, '')));
  v_category_id uuid;
  v_booking_id uuid;
  v_booking_ref text;
  v_leg jsonb;
  v_first_leg jsonb;
  v_leg_count integer;
  v_sequence smallint := 0;
  v_distance_km numeric(10, 2);
  v_days numeric(10, 2) := 1;
  v_estimated_duration text := null;
  v_estimated_quote_total numeric(12, 2) := null;
begin
  if p_customer_name is null or pg_catalog.char_length(pg_catalog.btrim(p_customer_name)) not between 2 and 120
     or p_customer_email is null or pg_catalog.char_length(p_customer_email) > 254
     or p_customer_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     or p_customer_phone is null or pg_catalog.char_length(pg_catalog.btrim(p_customer_phone)) not between 7 and 30
     or p_customer_phone !~ '^\+?[0-9[:space:]()-]+$'
     or pg_catalog.char_length(pg_catalog.regexp_replace(p_customer_phone, '[^0-9]', '', 'g')) not between 7 and 15
     or (p_customer_notes is not null and pg_catalog.char_length(p_customer_notes) > 1000)
     or p_service_type not in ('airport_transfer', 'day_trip', 'round_tour', 'vehicle_hire', 'custom')
     or p_journey_type not in ('one_way', 'return', 'multi_leg')
     or p_requested_currency not in ('LKR', 'USD')
     or p_passenger_count not between 1 and 50
     or p_luggage_count not between 0 and 50
     or p_idempotency_key is null
     or p_idempotency_key !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
     or pg_catalog.jsonb_typeof(p_legs) is distinct from 'array'
  then
    raise exception 'Booking details are invalid';
  end if;

  v_leg_count := pg_catalog.jsonb_array_length(p_legs);
  if (p_journey_type = 'one_way' and v_leg_count <> 1)
     or (p_journey_type = 'return' and v_leg_count <> 2)
     or (p_journey_type = 'multi_leg' and (v_leg_count < 2 or v_leg_count > 8))
     or v_leg_count > 8
  then
    raise exception 'The number of booking legs does not match the journey type';
  end if;

  if v_user_id is not null then
    if not exists (
      select 1
        from public.profiles as p
        join public.user_roles as ur on ur.user_id = p.id and ur.revoked_at is null
        join public.roles as r on r.id = ur.role_id and r.code = 'customer'
       where p.id = v_user_id and p.account_status = 'active'
    ) then
      v_user_id := null;
    end if;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(74124, pg_catalog.hashtext(p_idempotency_key));

  select vc.id
    into v_category_id
    from public.vehicle_categories as vc
   where vc.code = v_category_code
     and vc.is_active;
  if not found then
    raise exception 'The selected vehicle category is unavailable';
  end if;

  select b.id, b.booking_ref
    into v_booking_id, v_booking_ref
    from public.bookings as b
   where b.idempotency_key = p_idempotency_key;
  if found then
    if (select b.customer_user_id from public.bookings as b where b.id = v_booking_id)
       is distinct from v_user_id then
      raise exception 'Booking submission could not be completed';
    end if;
    return query select v_booking_id, v_booking_ref;
    return;
  end if;

  v_first_leg := p_legs -> 0;
  if v_first_leg is not null and pg_catalog.jsonb_typeof(v_first_leg) = 'object' then
    if nullif(v_first_leg ->> 'days', '') is not null then
      v_days := greatest(1::numeric, pg_catalog.round((v_first_leg ->> 'days')::numeric, 2));
    end if;
    if nullif(pg_catalog.btrim(coalesce(v_first_leg ->> 'estimated_duration', '')), '') is not null then
      v_estimated_duration := pg_catalog.left(pg_catalog.btrim(v_first_leg ->> 'estimated_duration'), 60);
    end if;
    if nullif(v_first_leg ->> 'estimated_quote_total', '') is not null then
      v_estimated_quote_total := greatest(0::numeric, pg_catalog.round((v_first_leg ->> 'estimated_quote_total')::numeric, 2));
    end if;
  end if;

  v_booking_ref := 'CT-' || pg_catalog.upper(
    pg_catalog.substr(pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 12)
  );
  insert into public.bookings as bk (
    booking_ref, customer_user_id, customer_name, customer_email, customer_phone,
    service_type, journey_type, requested_category_id, passenger_count,
    luggage_count, customer_notes, requested_currency, idempotency_key,
    days, estimated_duration, estimated_quote_total
  )
  values (
    v_booking_ref, v_user_id, pg_catalog.btrim(p_customer_name),
    pg_catalog.lower(pg_catalog.btrim(p_customer_email)),
    pg_catalog.btrim(p_customer_phone), p_service_type, p_journey_type,
    v_category_id, p_passenger_count, p_luggage_count,
    nullif(pg_catalog.btrim(coalesce(p_customer_notes, '')), ''),
    p_requested_currency, p_idempotency_key,
    v_days, v_estimated_duration, v_estimated_quote_total
  )
  returning bk.id into v_booking_id;

  for v_leg in select value from pg_catalog.jsonb_array_elements(p_legs)
  loop
    v_sequence := v_sequence + 1;
    if pg_catalog.jsonb_typeof(v_leg) is distinct from 'object'
       or pg_catalog.char_length(pg_catalog.btrim(coalesce(v_leg ->> 'pickup_location', ''))) not between 2 and 200
       or pg_catalog.char_length(pg_catalog.btrim(coalesce(v_leg ->> 'dropoff_location', ''))) not between 2 and 200
       or coalesce(v_leg ->> 'pickup_at', '') = ''
    then
      raise exception 'Each booking leg requires pickup, drop-off, and pickup time';
    end if;
    if (not v_is_admin and (v_leg ->> 'pickup_at')::timestamptz <= pg_catalog.now())
       or (nullif(v_leg ->> 'planned_end_at', '') is not null
           and (v_leg ->> 'planned_end_at')::timestamptz <= (v_leg ->> 'pickup_at')::timestamptz)
       or pg_catalog.char_length(coalesce(v_leg ->> 'flight_number', '')) > 20
       or pg_catalog.char_length(coalesce(v_leg ->> 'trip_notes', '')) > 1000
    then
      raise exception 'Booking leg schedule or details are invalid';
    end if;

    v_distance_km := null;
    if nullif(v_leg ->> 'distance_km', '') is not null then
      v_distance_km := pg_catalog.round((v_leg ->> 'distance_km')::numeric, 2);
      if v_distance_km < 0 or v_distance_km > 50000 then
        raise exception 'Booking leg schedule or details are invalid';
      end if;
    end if;

    insert into public.booking_legs (
      booking_id, sequence_no, pickup_location, dropoff_location, pickup_at,
      planned_end_at, flight_number, flight_arrival_at, trip_notes, distance_km
    )
    values (
      v_booking_id,
      v_sequence,
      pg_catalog.btrim(v_leg ->> 'pickup_location'),
      pg_catalog.btrim(v_leg ->> 'dropoff_location'),
      (v_leg ->> 'pickup_at')::timestamptz,
      nullif(v_leg ->> 'planned_end_at', '')::timestamptz,
      nullif(pg_catalog.btrim(v_leg ->> 'flight_number'), ''),
      nullif(v_leg ->> 'flight_arrival_at', '')::timestamptz,
      nullif(pg_catalog.btrim(v_leg ->> 'trip_notes'), ''),
      v_distance_km
    );
  end loop;

  return query select v_booking_id, v_booking_ref;
end;
$function$;

grant execute on function public.create_booking(
  text, text, text, text, text, text, smallint, smallint, text, char, text, jsonb
) to anon, authenticated, service_role;

-- Update list_operations_bookings to include distance_km, days, estimated_duration, estimated_quote_total
create or replace function public.list_operations_bookings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_result jsonb;
begin
  if not private.has_active_role((select auth.uid()), array['admin', 'super_admin']) then
    raise exception 'An active Admin is required';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', b.id,
        'booking_ref', b.booking_ref,
        'customer_name', b.customer_name,
        'customer_email', b.customer_email,
        'customer_phone', b.customer_phone,
        'service_type', b.service_type,
        'journey_type', b.journey_type,
        'booking_status', b.booking_status,
        'currency', b.requested_currency,
        'passenger_count', b.passenger_count,
        'luggage_count', b.luggage_count,
        'days', b.days,
        'estimated_duration', b.estimated_duration,
        'estimated_quote_total', b.estimated_quote_total,
        'customer_notes', b.customer_notes,
        'google_calendar_event_id', b.google_calendar_event_id,
        'google_calendar_synced_at', b.google_calendar_synced_at,
        'google_calendar_sync_error', b.google_calendar_sync_error,
        'created_at', b.created_at,
        'legs', coalesce((
          select pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'sequence_no', bl.sequence_no,
              'pickup_location', bl.pickup_location,
              'dropoff_location', bl.dropoff_location,
              'pickup_at', bl.pickup_at,
              'planned_end_at', bl.planned_end_at,
              'distance_km', bl.distance_km,
              'trip_status', bl.trip_status
            ) order by bl.sequence_no
          )
            from public.booking_legs as bl
           where bl.booking_id = b.id
        ), '[]'::jsonb),
        'assignment', (
          select pg_catalog.jsonb_build_object(
            'id', ba.id,
            'driver_user_id', ba.driver_user_id,
            'driver_name', dp.full_name,
            'driver_phone', dp.phone,
            'vehicle_id', ba.vehicle_id,
            'vehicle_name', v.display_name,
            'vehicle_registration', v.registration_number,
            'vehicle_category', vc.display_name,
            'assignment_status', ba.assignment_status
          )
            from public.booking_assignments as ba
            left join public.profiles as dp on dp.id = ba.driver_user_id
            left join public.vehicles as v on v.id = ba.vehicle_id
            left join public.vehicle_categories as vc on vc.id = v.category_id
           where ba.booking_id = b.id
             and ba.assignment_status in ('offered', 'accepted', 'in_progress', 'completed')
           order by ba.assigned_at desc
           limit 1
        ),
        'quotes', coalesce((
          select pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'id', q.id,
              'revision', q.revision,
              'currency', q.currency,
              'total', q.total,
              'quote_status', q.quote_status,
              'expires_at', q.expires_at,
              'has_guest_acceptance_link', q.acceptance_token_hash is not null,
              'token_expires_at', q.token_expires_at,
              'token_consumed_at', q.token_consumed_at,
              'token_revoked_at', q.token_revoked_at
            ) order by q.revision desc
          )
            from public.booking_quotes as q
           where q.booking_id = b.id
        ), '[]'::jsonb),
        'financials', (
          select pg_catalog.jsonb_build_object(
            'quote_id', aq.id,
            'quote_total', aq.total,
            'currency', aq.currency,
            'total_paid', coalesce(
              pg_catalog.sum(p.amount) filter (where p.entry_type = 'receipt'),
              0
            ),
            'net_paid', coalesce(
              pg_catalog.sum(case when p.entry_type = 'receipt' then p.amount else -p.amount end),
              0
            ),
            'outstanding_balance', greatest(
              aq.total - coalesce(
                pg_catalog.sum(case when p.entry_type = 'receipt' then p.amount else -p.amount end),
                0
              ),
              0
            ),
            'payment_status', case
              when coalesce(pg_catalog.sum(case when p.entry_type = 'receipt' then p.amount else -p.amount end), 0) >= aq.total then 'paid'
              when coalesce(pg_catalog.sum(case when p.entry_type = 'receipt' then p.amount else -p.amount end), 0) > 0 then 'partially_paid'
              else 'unpaid'
            end
          )
            from public.booking_quotes as aq
            left join public.payments as p on p.booking_id = b.id and p.quote_id = aq.id
           where aq.booking_id = b.id and aq.quote_status = 'accepted'
           group by aq.id, aq.total, aq.currency
           order by aq.revision desc
           limit 1
        )
      ) order by b.created_at desc
    ),
    '[]'::jsonb
  )
    into v_result
    from public.bookings as b;

  return v_result;
end;
$function$;

revoke all on function public.list_operations_bookings()
  from public, anon, authenticated, service_role;
grant execute on function public.list_operations_bookings()
  to authenticated;

-- Update suggest_booking_quote_total to incorporate saved distance_km on booking_legs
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
          and (pr.unit in ('booking', 'leg', 'passenger', 'day') or (pr.unit = 'km' and v_km > 0))
          and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
     )
   order by
     exists (
       select 1 from public.pricing_rules as pr2
        where pr2.package_id = pp.id
          and pr2.is_active
          and pr2.category_id = v_booking.requested_category_id
     ) desc,
     pp.valid_from desc nulls last,
     pp.created_at desc,
     pp.id
   limit 1;
  if v_package_id is null then
    return null;
  end if;

  for v_rule in
    select pr.unit, pr.amount, pr.min_quantity, pr.max_quantity
      from public.pricing_rules as pr
     where pr.package_id = v_package_id
       and pr.is_active
       and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
  loop
    v_quantity := case v_rule.unit
      when 'booking' then 1
      when 'leg' then v_legs
      when 'passenger' then v_booking.passenger_count
      when 'day' then v_days
      when 'km' then case when v_km > 0 then v_km else null end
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

-- Update issue_booking_quote to incorporate saved distance_km on booking_legs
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
          and (pr.unit in ('booking', 'leg', 'passenger', 'day') or (pr.unit = 'km' and v_km > 0))
          and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
     )
   order by
     exists (
       select 1 from public.pricing_rules as pr2
        where pr2.package_id = pp.id
          and pr2.is_active
          and pr2.category_id = v_booking.requested_category_id
     ) desc,
     pp.valid_from desc nulls last,
     pp.created_at desc,
     pp.id
   limit 1;
  if v_package_id is null then
    raise exception 'No active pricing package is configured for this service and currency';
  end if;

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
    select pr.id, pr.rule_type, pr.unit, pr.amount, pr.min_quantity,
           pr.max_quantity
      from public.pricing_rules as pr
     where pr.package_id = v_package_id
       and pr.is_active
       and (pr.category_id is null or pr.category_id = v_booking.requested_category_id)
     order by pr.id
  loop
    v_quantity := case v_rule.unit
      when 'booking' then 1
      when 'leg' then v_legs
      when 'passenger' then v_booking.passenger_count
      when 'day' then v_days
      when 'km' then case when v_km > 0 then v_km else null end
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
    insert into public.booking_quote_lines (
      quote_id, pricing_rule_id, description, quantity, unit_amount, line_total
    )
    values (
      v_quote_id, v_rule.id, v_rule.rule_type || ' (' || v_rule.unit || ')',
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

-- Enhance calculate_booking_quote_preview with service-type alias normalization and category-specific priority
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
          and (pr.category_id is null or p_category_id is null or pr.category_id = p_category_id)
     )
   order by
     (p_category_id is not null and exists (
       select 1 from public.pricing_rules as pr2
        where pr2.package_id = pp.id
          and pr2.is_active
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
        'days', v_days,
        'passengers', v_passengers,
        'legs', v_legs,
        'km', v_km
      ),
      'lines', '[]'::jsonb,
      'message', 'No active pricing package/rule matches this service, vehicle category, and currency. Manual quotation pricing can still be entered in Bookings.'
    );
  end if;

  for v_rule in
    select pr.id, pr.rule_type, pr.unit, pr.amount, pr.min_quantity, pr.max_quantity,
           pr.category_id, vc.display_name as category_name
      from public.pricing_rules as pr
      left join public.vehicle_categories as vc on vc.id = pr.category_id
     where pr.package_id = v_package.id
       and pr.is_active
       and (pr.category_id is null or (p_category_id is not null and pr.category_id = p_category_id))
     order by pr.created_at desc, pr.id
  loop
    v_quantity := case v_rule.unit
      when 'booking' then 1
      when 'leg' then v_legs
      when 'passenger' then v_passengers
      when 'day' then v_days
      when 'km' then case when v_km > 0 then v_km else null end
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

    v_lines := v_lines || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'rule_id', v_rule.id,
        'rule_type', v_rule.rule_type,
        'unit', v_rule.unit,
        'category_id', v_rule.category_id,
        'category_name', coalesce(v_rule.category_name, 'All Categories'),
        'quantity', v_quantity,
        'unit_amount', v_rule.amount,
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
        'days', v_days,
        'passengers', v_passengers,
        'legs', v_legs,
        'km', v_km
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
      'days', v_days,
      'passengers', v_passengers,
      'legs', v_legs,
      'km', v_km
    ),
    'lines', v_lines,
    'message', 'Calculated from ' || v_matched || ' active rule(s) in package "' || v_package.name || '".'
  );
end;
$function$;

revoke all on function public.calculate_booking_quote_preview(text, uuid, text, numeric, integer, integer, numeric)
  from public, anon, authenticated, service_role;
grant execute on function public.calculate_booking_quote_preview(text, uuid, text, numeric, integer, integer, numeric)
  to authenticated;

-- Public-safe live quote preview across all active vehicle categories (exposes no internal package codes or rule IDs)
create or replace function public.calculate_public_quote_previews(
  p_service_type text,
  p_currency text default 'LKR',
  p_days numeric default 1,
  p_passengers integer default 1,
  p_legs integer default 1,
  p_km numeric default 0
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
  v_category record;
  v_package_id uuid;
  v_rule record;
  v_quantity numeric(10, 2);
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
            and (pr.category_id is null or pr.category_id = v_category.id)
       )
     order by
       exists (
         select 1 from public.pricing_rules as pr2
          where pr2.package_id = pp.id
            and pr2.is_active
            and pr2.category_id = v_category.id
       ) desc,
       pp.valid_from desc nulls last,
       pp.created_at desc,
       pp.id
     limit 1;

    if v_package_id is not null then
      for v_rule in
        select pr.rule_type, pr.unit, pr.amount, pr.min_quantity, pr.max_quantity
          from public.pricing_rules as pr
         where pr.package_id = v_package_id
           and pr.is_active
           and (pr.category_id is null or pr.category_id = v_category.id)
         order by pr.created_at desc, pr.id
      loop
        v_quantity := case v_rule.unit
          when 'booking' then 1
          when 'leg' then v_legs
          when 'passenger' then v_passengers
          when 'day' then v_days
          when 'km' then case when v_km > 0 then v_km else null end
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

        v_lines := v_lines || pg_catalog.jsonb_build_array(
          pg_catalog.jsonb_build_object(
            'label', v_rule.rule_type,
            'unit', v_rule.unit,
            'quantity', v_quantity,
            'unit_amount', v_rule.amount,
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
        'total', case when v_matched > 0 then v_total else null end,
        'breakdown', pg_catalog.jsonb_build_object(
          'base', v_base_total,
          'km', v_km_total,
          'day', v_day_total,
          'other', v_other_total
        ),
        'lines', v_lines
      )
    );
  end loop;

  return v_result;
end;
$function$;

revoke all on function public.calculate_public_quote_previews(text, text, numeric, integer, integer, numeric)
  from public, anon, authenticated, service_role;
grant execute on function public.calculate_public_quote_previews(text, text, numeric, integer, integer, numeric)
  to anon, authenticated, service_role;
