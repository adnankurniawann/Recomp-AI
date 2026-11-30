/**
 * The reduced platform fee for active mentors, in percent. The tier itself (rates and the session
 * threshold) lives in SQL: mentor_fee_rate() and mentor_fee_threshold() in
 * supabase/migrations/0024_mentor_fee_tiers.sql. Keep this in step with mentor_fee_rate().
 */
export const ACTIVE_MENTOR_FEE_PERCENT = 10;

/**
 * The platform fee of a stored booking as a whole percent: price 75000, fee 11250 → 15.
 * Returns null for a free booking, where there is no rate to show.
 */
export function feePercent(price: number, platformFee: number): number | null {
  if (price <= 0) return null;
  return Math.round((platformFee / price) * 100);
}
