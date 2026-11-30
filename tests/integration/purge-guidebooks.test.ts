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

// purge_finished_guidebook_extractions (migration 0021).
describe.skipIf(!hasLocalDb)("purging guidebook extractions of finished competitions", () => {
  let leader: Student;
  let finished: string;
  let running: string;

  beforeAll(async () => {
    leader = await createStudent("ketua");
    [finished, running] = await Promise.all([createCompetition(), createCompetition()]);
    await admin().from("competitions").update({ event_date: "2020-01-01" }).eq("id", finished);
    await admin().from("competitions").update({ event_date: "2999-01-01" }).eq("id", running);
  });
  afterAll(async () => {
    await Promise.all([deleteCompetition(finished), deleteCompetition(running)]);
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
    const [old, current] = await Promise.all([extraction(finished), extraction(running)]);
    const team = await createTeam(leader, finished, [{ name: "Backend", slots: 1 }]);
    await admin().from("teams").update({ extraction_id: old }).eq("id", team.teamId);

    const { error } = await admin().rpc("purge_finished_guidebook_extractions");
    expect(error).toBeNull();

    const left = await admin()
      .from("competition_extractions")
      .select("id")
      .in("id", [old, current]);
    expect(left.data).toEqual([{ id: current }]);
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
