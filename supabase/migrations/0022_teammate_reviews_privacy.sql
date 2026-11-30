-- Fix for migration 0019: teammate_reviews was readable by everyone, reviewer_id included, so the API showed who rated
-- whom while the profile shows ratings anonymously. Now a student reads only the ratings they
-- gave (the team page needs them); everyone else gets the anonymous summary below.
-- ranking_candidates is security definer, so the ranking still sees every rating.

drop policy "teammate reviews readable by everyone" on teammate_reviews;
create policy "teammate reviews readable by their reviewer" on teammate_reviews
  for select using (reviewer_id = current_profile_id());

-- The profile's "Ulasan rekan tim": count, average and the five newest comments, without reviewers.
create or replace function teammate_review_summary(p_profile uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'count',    (select count(*) from teammate_reviews where reviewee_id = p_profile),
    'average',  (select avg(rating) from teammate_reviews where reviewee_id = p_profile),
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object('comment', c.comment, 'rating', c.rating))
      from (
        select comment, rating from teammate_reviews
        where reviewee_id = p_profile and comment is not null
        order by updated_at desc
        limit 5
      ) c
    ), '[]')
  )
$$;

grant execute on function teammate_review_summary(uuid) to anon, authenticated;
