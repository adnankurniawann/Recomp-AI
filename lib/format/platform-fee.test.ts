import { describe, expect, it } from "vitest";
import { feePercent } from "./platform-fee";

describe("feePercent", () => {
  it.each([
    [75000, 11250, 15],
    [75000, 7500, 10],
    // Rounded fees from create_booking still read as their tier.
    [75001, 11250, 15],
    [75005, 7501, 10],
    // Bookings made before 0017 keep the 20% they were stored with.
    [75000, 15000, 20],
  ])("price %d, fee %d → %d%%", (price, fee, expected) => {
    expect(feePercent(price, fee)).toBe(expected);
  });

  it("has no rate for a free booking", () => {
    expect(feePercent(0, 0)).toBeNull();
  });
});
