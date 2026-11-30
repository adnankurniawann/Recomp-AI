-- Students suggest a competition the team hasn't listed yet. A suggestion lands unpublished with
-- submission_status 'pending' and only its author (and admins) can see it. An admin verifies it:
-- publishing it marks it 'approved', rejecting it marks it 'rejected' with an optional note.
-- Competitions the admins add themselves keep submission_status null.

alter table competitions
  add column submission_status approval_t,
  add column review_note text check (char_length(review_note) <= 300),
  add column suggested_guidebook_url text check (char_length(suggested_guidebook_url) <= 500);

create index competitions_pending on competitions(created_at) where submission_status = 'pending';

create policy "own suggestions readable by author" on competitions
  for select using (created_by = current_profile_id());

-- A student can only insert a hidden, pending suggestion under their own name, with no files,
-- and at most 5 waiting at once.
create policy "students suggest competitions" on competitions
  for insert with check (
    created_by = current_profile_id()
    and submission_status = 'pending'
    and not is_published and not is_featured and not is_simulated
    and poster_path is null and guidebook_path is null
    and (
      select count(*) from competitions c
      where c.created_by = current_profile_id() and c.submission_status = 'pending'
    ) < 5
  );

-- Publishing a pending suggestion from anywhere (approve button or the edit form) approves it.
create or replace function approve_published_suggestion() returns trigger
language plpgsql as $$
begin
  if new.is_published and old.submission_status = 'pending' then
    new.submission_status := 'approved';
  end if;
  return new;
end $$;

create trigger competitions_approve_on_publish
  before update on competitions
  for each row execute function approve_published_suggestion();
