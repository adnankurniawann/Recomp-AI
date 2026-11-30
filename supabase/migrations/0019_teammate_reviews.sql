-- Teammate reviews: after a competition is over, each member rates every other member of the
-- same team, 1 to 5 stars with an optional comment. Migration 0020 feeds the ratings into the
-- ranking. Ratings only ever come from people who were on the same team, never from an LLM.

create table teammate_reviews (
  team_id     uuid not null references teams(id) on delete cascade,
  reviewer_id uuid not null references profiles(id) on delete cascade,
  reviewee_id uuid not null references profiles(id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (team_id, reviewer_id, reviewee_id),
  check (reviewer_id <> reviewee_id)
);
create index teammate_reviews_reviewee on teammate_reviews(reviewee_id);

-- Ratings are public reputation, shown on the profile. Writes only go through the function below.
alter table teammate_reviews enable row level security;
create policy "teammate reviews readable by everyone" on teammate_reviews
  for select using (true);

-- The competition is over once its event date (or, without one, its registration deadline) has
-- passed, or the team was archived.
create or replace function submit_teammate_review(
  p_team uuid, p_reviewee uuid, p_rating int, p_comment text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me   uuid := current_profile_id();
  v_over boolean;
begin
  if v_me is null then
    raise exception 'AUTH_REQUIRED' using errcode = 'P0001';
  end if;
  if v_me = p_reviewee or p_rating not between 1 and 5 then
    raise exception 'VALIDATION' using errcode = 'P0001';
  end if;
  if (select count(*) from team_members
      where team_id = p_team and profile_id in (v_me, p_reviewee)) < 2 then
    raise exception 'NOT_MEMBER' using errcode = 'P0001';
  end if;

  select t.status = 'archived' or coalesce(c.event_date, c.registration_deadline) < current_date
    into v_over
    from teams t join competitions c on c.id = t.competition_id
    where t.id = p_team;
  if not coalesce(v_over, false) then
    raise exception 'COMPETITION_NOT_OVER' using errcode = 'P0001';
  end if;

  insert into teammate_reviews (team_id, reviewer_id, reviewee_id, rating, comment)
  values (p_team, v_me, p_reviewee, p_rating, nullif(trim(p_comment), ''))
  on conflict (team_id, reviewer_id, reviewee_id) do update
    set rating = excluded.rating, comment = excluded.comment, updated_at = now();
end $$;

revoke execute on function submit_teammate_review(uuid, uuid, int, text) from public, anon;
grant execute on function submit_teammate_review(uuid, uuid, int, text) to authenticated;
