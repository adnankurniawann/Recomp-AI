-- Tiered simulated platform fee (PRD F-MNT-03): 15% by default, 10% once a mentor has completed
-- mentor_fee_threshold() sessions. A session is a booking with status 'paid' or 'done' (nothing
-- moves bookings to 'done' yet, so both count).
--
-- Redefines create_booking from 0017_platform_fee_15.sql; only the fee line and the comment change.
-- The rate is decided when a booking is created and stored in platform_fee and mentor_share, so
-- existing bookings keep their values.

-- Sessions a mentor needs before the platform fee drops to 10%. Change the tier here.
create or replace function mentor_fee_threshold() returns int
language sql immutable as $$ select 10 $$;

-- mentor_fee_rate: the platform fee rate for a new booking with this mentor, 0.15 or 0.10.
-- Security definer so it counts every booking of the mentor, not only those the caller's RLS shows.
create or replace function mentor_fee_rate(p_mentor uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select case when count(*) >= mentor_fee_threshold() then 0.10 else 0.15 end
  from bookings
  where mentor_id = p_mentor and status in ('paid', 'done')
$$;

revoke execute on function mentor_fee_rate(uuid) from public, anon, authenticated;

-- create_booking: a member books one slot of a mentor's service for their team. The booking waits
-- for payment with the platform fee from mentor_fee_rate() (15%, or 10% for an active mentor).
-- Calling it again for the same team, service and slot returns the waiting booking, so a double
-- click doesn't fail.
create or replace function create_booking(p_team uuid, p_service uuid, p_slot uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_me      uuid := current_profile_id();
  v_team    teams;
  v_service mentor_services;
  v_slot    mentor_slots;
  v_old     bookings;
  v_fee     int;
  v_id      uuid;
begin
  if v_me is null then
    raise exception 'AUTH_REQUIRED' using errcode = 'P0001';
  end if;

  select * into v_slot from mentor_slots where id = p_slot for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_team from teams where id = p_team;
  if not found or not is_team_member(p_team) then
    raise exception 'NOT_MEMBER' using errcode = 'P0001';
  end if;
  if v_team.status = 'archived' then
    raise exception 'FORBIDDEN' using errcode = 'P0001';
  end if;

  select s.* into v_service from mentor_services s
  join mentors m on m.id = s.mentor_id and m.is_active
  where s.id = p_service;
  if not found or v_service.mentor_id <> v_slot.mentor_id then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_slot.is_booked or v_slot.starts_at <= now() then
    raise exception 'SLOT_TAKEN' using errcode = 'P0001';
  end if;

  select * into v_old from bookings where slot_id = p_slot for update;
  if found then
    if v_old.team_id = p_team and v_old.service_id = p_service
       and v_old.status = 'pending_payment' then
      return v_old.id;
    end if;
    if v_old.status = 'pending_payment' and v_old.created_at < now() - booking_hold() then
      delete from bookings where id = v_old.id;
    else
      raise exception 'SLOT_TAKEN' using errcode = 'P0001';
    end if;
  end if;

  -- mentor_share is price minus the rounded fee, so the two always add up to price.
  v_fee := round(v_service.price * mentor_fee_rate(v_service.mentor_id));
  insert into bookings
    (team_id, booked_by, mentor_id, service_id, slot_id, price, platform_fee, mentor_share)
  values
    (p_team, v_me, v_service.mentor_id, v_service.id, p_slot, v_service.price, v_fee,
     v_service.price - v_fee)
  returning id into v_id;
  return v_id;
end $$;
