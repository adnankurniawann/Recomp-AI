import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  addMember,
  admin,
  createCompetition,
  createStudent,
  createTeam,
  deleteCompetition,
  deleteStudents,
  hasLocalDb,
  type Student,
  type TestTeam,
} from "./supabase";

// Teammate reviews (migrations 0019 and 0020).
describe.skipIf(!hasLocalDb)("teammate reviews", () => {
  let leader: Student;
  let member: Student;
  let outsider: Student;
  let competitionId: string;
  let team: TestTeam;

  beforeAll(async () => {
    [leader, member, outsider] = await Promise.all([
      createStudent("ketua"),
      createStudent("anggota"),
      createStudent("luar"),
    ]);
    competitionId = await createCompetition();
    team = await createTeam(leader, competitionId, [{ name: "Backend", slots: 1 }]);
    await addMember(team.teamId, competitionId, member.profileId, null);
  });
  afterAll(async () => {
    await deleteCompetition(competitionId);
    await deleteStudents();
  });

  const review = (by: Student, of: Student, rating = 5) =>
    by.db.rpc("submit_teammate_review", {
      p_team: team.teamId,
      p_reviewee: of.profileId,
      p_rating: rating,
      p_comment: " Rajin ",
    });
  const setEventDate = (date: string | null) =>
    admin().from("competitions").update({ event_date: date }).eq("id", competitionId);

  it("waits until the competition is over", async () => {
    await setEventDate("2999-01-01");
    expect((await review(leader, member)).error?.message).toBe("COMPETITION_NOT_OVER");
  });

  it("saves and updates a teammate's rating once it is over", async () => {
    await setEventDate("2020-01-01");
    expect((await review(leader, member, 4)).error).toBeNull();
    expect((await review(leader, member, 5)).error).toBeNull();
    const { data } = await outsider.db
      .from("teammate_reviews")
      .select("rating, comment")
      .eq("reviewee_id", member.profileId);
    expect(data).toEqual([{ rating: 5, comment: "Rajin" }]);
  });

  it("refuses outsiders, self-reviews and direct inserts", async () => {
    expect((await review(outsider, member)).error?.message).toBe("NOT_MEMBER");
    expect((await review(member, outsider)).error?.message).toBe("NOT_MEMBER");
    expect((await review(member, member)).error?.message).toBe("VALIDATION");
    const { error } = await member.db.from("teammate_reviews").insert({
      team_id: team.teamId,
      reviewer_id: member.profileId,
      reviewee_id: leader.profileId,
      rating: 5,
    });
    expect(error?.code).toBe("42501");
  });

  it("adds a ±10-point teamwork weight with a neutral 3-star prior", async () => {
    const { data } = await admin()
      .from("matching_config")
      .select("weights, review_prior")
      .eq("active", true)
      .single();
    expect((data?.weights as Record<string, number>).teamwork).toBe(0.1);
    expect(Number(data?.review_prior)).toBe(3);
  });
});
