import { describe, expect, it } from "vitest";
import { suggestCompetitionSchema, suggestionSlug } from "./suggestion";

const valid = {
  name: "Hackathon Kota Hijau 2027",
  organizer: "Dinas Kominfo",
  category: "hackathon",
  description: "",
  registrationDeadline: "2027-01-10",
  eventDate: "",
  teamMin: 2,
  teamMax: 4,
  officialUrl: "https://example.com/lomba",
  guidebookUrl: "",
} as const;

describe("suggestCompetitionSchema", () => {
  it("accepts a complete suggestion and empties optional fields to null", () => {
    const r = suggestCompetitionSchema.parse(valid);
    expect(r.eventDate).toBeNull();
    expect(r.guidebookUrl).toBeNull();
    expect(r.officialUrl).toBe("https://example.com/lomba");
  });

  it("requires an https official link", () => {
    expect(suggestCompetitionSchema.safeParse({ ...valid, officialUrl: "" }).success).toBe(false);
    expect(
      suggestCompetitionSchema.safeParse({ ...valid, officialUrl: "http://example.com" }).success,
    ).toBe(false);
  });

  it("rejects a team max below the min", () => {
    const r = suggestCompetitionSchema.safeParse({ ...valid, teamMin: 4, teamMax: 2 });
    expect(r.error?.issues[0]?.path).toEqual(["teamMax"]);
  });
});

describe("suggestionSlug", () => {
  it("turns a name into a slug the admin form accepts", () => {
    expect(suggestionSlug("Lomba UI/UX Nasional — 2027!", "a1b2")).toBe(
      "lomba-ui-ux-nasional-2027-a1b2",
    );
    expect(suggestionSlug("Été Café", "x9")).toBe("ete-cafe-x9");
    expect(suggestionSlug("!!!", "x9")).toBe("lomba-x9");
  });
});
