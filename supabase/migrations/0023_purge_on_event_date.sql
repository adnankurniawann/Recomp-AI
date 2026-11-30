-- Fix for migration 0021: the purge used the registration deadline when a competition had no
-- event date, so it deleted the guidebook extractions as soon as registration closed, while the
-- competition was still running. Only a passed event date counts now; without one the extractions stay.

create or replace function purge_finished_guidebook_extractions() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_finished uuid[];
  v_deleted  int;
begin
  select coalesce(array_agg(id), '{}') into v_finished
    from competitions
    where event_date < current_date;

  update teams set extraction_id = null
    where extraction_id in (
      select id from competition_extractions where competition_id = any(v_finished)
    );
  delete from competition_extractions where competition_id = any(v_finished);
  get diagnostics v_deleted = row_count;
  return v_deleted;
end $$;
