-- Forget a competition's guidebook extractions (the AI's summary, dates, criteria and suggested
-- roles) once the competition is over: its event date, or without one its registration deadline,
-- has passed. Nobody forms a team for it anymore, so the cached result is only stale data.
-- The guidebook PDF itself stays, so an admin can still download it.
-- Teams that started from an extraction keep their roles; only their extraction_id link is cleared.

-- Unlink teams first, then delete, in separate statements so the foreign key sees the update.
create or replace function purge_finished_guidebook_extractions() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_finished uuid[];
  v_deleted  int;
begin
  select coalesce(array_agg(id), '{}') into v_finished
    from competitions
    where coalesce(event_date, registration_deadline) < current_date;

  update teams set extraction_id = null
    where extraction_id in (
      select id from competition_extractions where competition_id = any(v_finished)
    );
  delete from competition_extractions where competition_id = any(v_finished);
  get diagnostics v_deleted = row_count;
  return v_deleted;
end $$;

revoke execute on function purge_finished_guidebook_extractions() from public, anon, authenticated;

-- Run it every day at 00:05 WIB (17:05 UTC), and once now for competitions already over.
create extension if not exists pg_cron;
select cron.schedule(
  'purge-finished-guidebook-extractions',
  '5 17 * * *',
  'select public.purge_finished_guidebook_extractions()'
);
select purge_finished_guidebook_extractions();
