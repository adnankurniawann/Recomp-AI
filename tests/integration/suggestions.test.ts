import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  admin,
  createStudent,
  deleteCompetition,
  deleteStudents,
  hasLocalDb,
  type Student,
} from "./supabase";

// Competition suggestions (migration 0018).
describe.skipIf(!hasLocalDb)("competition suggestions", () => {
  let student: Student;
  let other: Student;
  const ids: string[] = [];

  beforeAll(async () => {
    [student, other] = await Promise.all([createStudent("pengusul"), createStudent("lain")]);
  });
  afterAll(async () => {
    await Promise.all(ids.map(deleteCompetition));
    await deleteStudents();
  });

  const suggest = (by: Student, extra: Record<string, unknown> = {}) =>
    by.db
      .from("competitions")
      .insert({
        slug: `usul-${randomUUID().slice(0, 8)}`,
        name: "Lomba usulan",
        organizer: "Tes",
        category: "hackathon",
        created_by: by.profileId,
        submission_status: "pending",
        is_published: false,
        ...extra,
      })
      .select("id")
      .single();

  it("lets a student add a hidden, pending suggestion only they can see", async () => {
    const { data, error } = await suggest(student);
    expect(error).toBeNull();
    ids.push(data!.id);
    const seen = (s: Student) => s.db.from("competitions").select("id").eq("id", data!.id);
    expect((await seen(student)).data).toHaveLength(1);
    expect((await seen(other)).data).toEqual([]);
  });

  it("refuses a suggestion that publishes or features itself", async () => {
    expect((await suggest(student, { is_published: true })).error?.code).toBe("42501");
    expect((await suggest(student, { is_featured: true })).error?.code).toBe("42501");
    expect((await suggest(student, { created_by: other.profileId })).error?.code).toBe("42501");
  });

  it("marks a suggestion approved when it is published", async () => {
    const id = ids[0]!;
    await admin().from("competitions").update({ is_published: true }).eq("id", id);
    const { data } = await other.db
      .from("competitions")
      .select("submission_status")
      .eq("id", id)
      .single();
    expect(data?.submission_status).toBe("approved");
  });
});
