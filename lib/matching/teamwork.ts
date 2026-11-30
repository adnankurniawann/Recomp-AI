// Teamwork helpers shared by score.ts and reasons.ts; kept apart so those two don't import each other.
import type { CandidateInput, MatchingConfig } from "./types";

/** Ratings count only from this many reviews on, so one or two reviews can't swing a newcomer. */
export const reviewsCount = (reviews: CandidateInput["reviews"], cfg: MatchingConfig) =>
  !!reviews && reviews.count > 0 && reviews.count >= cfg.reviewMinCount;

/**
 * Teamwork is a bonus or penalty on top of the other five factors: ±weight at 5 or 1 stars, 0 at
 * the neutral 3. So candidates without reviews keep exactly the score they had before reviews.
 * An older matching_config row may have no teamwork weight yet.
 */
export const teamworkShift = (teamwork: number, weight = 0) => weight * (2 * teamwork - 1);
