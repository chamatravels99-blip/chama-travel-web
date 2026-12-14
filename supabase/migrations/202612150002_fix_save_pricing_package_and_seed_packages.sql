-- Forward-only migration:
-- 1. Fix public.save_pricing_package to normalize service_type aliases, currency, and code,
--    while preserving strict super_admin security checks and clear error messages.
-- 2. Safely seed active LKR & USD packages for Point to Point, Airport Transfer, Day Trip,
--    and Chauffeur Tour where not already present (preserving existing production packages untouched).

create or replace function public.save_pricing_package(
  p_package_id uuid,
  p_code text,
  p_name text,
  p_service_type text,
  p_currency character,
  p_is_active boolean,
  p_valid_from timestamp with time zone,
  p_valid_until timestamp with time zone
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_code text := pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_code, '')), '\s+', '-', 'g');
  v_name text := pg_catalog.btrim(coalesce(p_name, ''));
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
  v_currency text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_currency::text, '')));
  v_package_id uuid;
begin
  if not exists (
    select 1 from public.profiles as p
    join public.user_roles as ur on ur.user_id = p.id and ur.revoked_at is null
    join public.roles as r on r.id = ur.role_id
     where p.id = v_actor and p.account_status = 'active'
       and r.code = 'super_admin'
  ) then
    raise exception 'An active Super Admin is required to modify pricing packages';
  end if;

  if v_code !~ '^[A-Za-z0-9_-]{2,60}$' then
    raise exception 'Package code must be 2 to 60 characters using only letters, numbers, hyphens, or underscores';
  end if;
  if pg_catalog.char_length(v_name) not between 2 and 120 then
    raise exception 'Package name must be between 2 and 120 characters';
  end if;
  if v_service_type = '' then
    raise exception 'Service type is invalid';
  end if;
  if v_currency not in ('LKR', 'USD') then
    raise exception 'Currency must be LKR or USD';
  end if;
  if p_is_active is null then
    raise exception 'Package active status is required';
  end if;
  if p_valid_from is not null and p_valid_until is not null and p_valid_until <= p_valid_from then
    raise exception 'Valid Until date must be after Valid From date';
  end if;

  if p_package_id is null then
    insert into public.pricing_packages (
      code, name, service_type, currency, is_active, valid_from, valid_until, created_by
    ) values (
      v_code, v_name, v_service_type, v_currency::char(3),
      p_is_active, p_valid_from, p_valid_until, v_actor
    ) returning id into v_package_id;
  else
    update public.pricing_packages
       set code = v_code,
           name = v_name,
           service_type = v_service_type,
           currency = v_currency::char(3),
           is_active = p_is_active,
           valid_from = p_valid_from,
           valid_until = p_valid_until
     where id = p_package_id
     returning id into v_package_id;
    if not found then
      raise exception 'Pricing package is unavailable';
    end if;
  end if;
  return v_package_id;
end;
$function$;

revoke all on function public.save_pricing_package(uuid, text, text, text, character, boolean, timestamp with time zone, timestamp with time zone)
  from public, anon, authenticated, service_role;
grant execute on function public.save_pricing_package(uuid, text, text, text, character, boolean, timestamp with time zone, timestamp with time zone)
  to authenticated;

-- Safely seed active LKR & USD pricing packages for core service types without touching existing packages
insert into public.pricing_packages (code, name, service_type, currency, is_active)
select v.code, v.name, v.service_type, v.currency::char(3), true
from (
  values
    ('POINT-TO-POINT-LKR', 'Point to Point Transfers (LKR)', 'vehicle_hire', 'LKR'),
    ('POINT-TO-POINT-USD', 'Point to Point Transfers (USD)', 'vehicle_hire', 'USD'),
    ('AIRPORT-TRANSFER-LKR', 'Airport Transfers (LKR)', 'airport_transfer', 'LKR'),
    ('AIRPORT-TRANSFER-USD', 'Airport Transfers (USD)', 'airport_transfer', 'USD'),
    ('DAY-TRIP-LKR', 'Day Trips (LKR)', 'day_trip', 'LKR'),
    ('DAY-TRIP-USD', 'Day Trips (USD)', 'day_trip', 'USD'),
    ('CHAUFFEUR-TOUR-LKR', 'Chauffeur Tours (LKR)', 'round_tour', 'LKR'),
    ('CHAUFFEUR-TOUR-USD', 'Chauffeur Tours (USD)', 'round_tour', 'USD')
) as v(code, name, service_type, currency)
where not exists (
  select 1
    from public.pricing_packages as existing
   where existing.code = v.code
      or (
        existing.service_type = v.service_type
        and pg_catalog.btrim(existing.currency) = v.currency
        and existing.is_active = true
        and (existing.valid_until is null or existing.valid_until > pg_catalog.now())
      )
);
