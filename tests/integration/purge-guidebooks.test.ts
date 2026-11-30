import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  admin,
  createCompetition,
  createStudent,
  createTeam,
  deleteCompetition,
  deleteStudents,
  hasLocalDb,
  type Student,
} from "./supabase";

// purge_finished_guidebook_extractions (migrations 0021 and 0023).
describe.skipIf(!hasLocalDb)("purging guidebook extractions of finished competitions", () => {
  let leader: Student;
  let finished: string;
  let running: string;
  let undated: string;

  beforeAll(async () => {
    leader = await createStudent("ketua");
    [finished, running, undated] = await Promise.all([
      createCompetition(),
      createCompetition(),
      createCompetition(),
    ]);
    await admin().from("competitions").update({ event_date: "2020-01-01" }).eq("id", finished);
    await admin().from("competitions").update({ event_date: "2999-01-01" }).eq("id", running);
    // Registration closed but no event date: the competition may still be running.
    await admin()
      .from("competitions")
      .update({ event_date: null, registration_deadline: "2020-01-01" })
      .eq("id", undated);
  });
  afterAll(async () => {
    await Promise.all([finished, running, undated].map(deleteCompetition));
    await deleteStudents();
  });

  const extraction = async (competitionId: string) => {
    const { data, error } = await admin()
      .from("competition_extractions")
      .insert({ competition_id: competitionId, status: "reviewed", data: { roles: [] } })
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  };

  it("deletes only finished competitions' extractions and unlinks their teams", async () => {
    const [old, current, kept] = await Promise.all([
      extraction(finished),
      extraction(running),
      extraction(undated),
    ]);
    const team = await createTeam(leader, finished, [{ name: "Backend", slots: 1 }]);
    await admin().from("teams").update({ extraction_id: old }).eq("id", team.teamId);

    const { error } = await admin().rpc("purge_finished_guidebook_extractions");
    expect(error).toBeNull();

    const left = await admin()
      .from("competition_extractions")
      .select("id")
      .in("id", [old, current, kept])
      .order("id");
    expect(left.data).toEqual(
      [{ id: current }, { id: kept }].sort((a, b) => a.id.localeCompare(b.id)),
    );
    const t = await admin().from("teams").select("extraction_id").eq("id", team.teamId).single();
    expect(t.data?.extraction_id).toBeNull();
    const roles = await admin().from("team_roles").select("id").eq("team_id", team.teamId);
    expect(roles.data).toHaveLength(1);
  });

  it("can't be called by a student", async () => {
    const { error } = await leader.db.rpc("purge_finished_guidebook_extractions");
    expect(error).not.toBeNull();
  });
});
