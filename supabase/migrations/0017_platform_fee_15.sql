-- Lower the simulated platform fee from 20% to 15% (PRD F-MNT-03).
--
-- Redefines create_booking from 0011_bookings.sql; only the fee line and the split in the comment
-- change. Existing bookings keep the price, platform_fee and mentor_share they were stored with.

-- create_booking: a member books one slot of a mentor's service for their team. The booking waits
-- for payment with the price split 85/15. Calling it again for the same team, service and slot
-- returns the waiting booking, so a double click doesn't fail.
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

  v_fee := round(v_service.price * 0.15);
  insert into bookings
    (team_id, booked_by, mentor_id, service_id, slot_id, price, platform_fee, mentor_share)
  values
    (p_team, v_me, v_service.mentor_id, v_service.id, p_slot, v_service.price, v_fee,
     v_service.price - v_fee)
  returning id into v_id;
  return v_id;
end $$;
