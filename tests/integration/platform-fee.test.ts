import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/types";
import {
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

type BookingStatus = Database["public"]["Enums"]["booking_status_t"];

// F-MNT-03: the tiered platform fee (mentor_fee_rate, mentor_fee_threshold, migration 0022).
// The threshold is 10 sessions; a session is a booking that is 'paid' or 'done'.
describe.skipIf(!hasLocalDb)("tiered platform fee", () => {
  let member: Student;
  let competitionId: string;
  let team: TestTeam;
  const mentor = randomUUID();
  const service = randomUUID();
  const halfService = randomUUID();
  const slots = [randomUUID(), randomUUID()];
  let firstBooking: string;

  // Past bookings made by admin, stored with the old 20% split, to count as sessions.
  const history = (status: BookingStatus, n: number) =>
    admin()
      .from("bookings")
      .insert(
        Array.from({ length: n }, () => ({
          team_id: team.teamId,
          booked_by: member.profileId,
          mentor_id: mentor,
          service_id: service,
          price: 75000,
          platform_fee: 15000,
          mentor_share: 60000,
          status,
        })),
      );

  const split = async (id: string) =>
    (
      await member.db
        .from("bookings")
        .select("price, platform_fee, mentor_share")
        .eq("id", id)
        .single()
    ).data;

  const rate = async () => (await admin().rpc("mentor_fee_rate", { p_mentor: mentor })).data;

  beforeAll(async () => {
    member = await createStudent("tarif");
    competitionId = await createCompetition();
    team = await createTeam(member, competitionId, [{ name: "Backend", slots: 2 }]);

    const db = admin();
    const steps = [
      () =>
        db.from("mentors").insert({
          id: mentor,
          display_name: "Mentor Tarif",
          roles: ["backend"],
          headline: "Juara 1",
          is_simulated: true,
        }),
      () =>
        db.from("mentor_services").insert([
          { id: service, mentor_id: mentor, name: "Review", duration_min: 30, price: 75001 },
          // 10% of 75005 is 7500.5, so the fee shows how round() breaks a tie on the 10% tier.
          {
            id: halfService,
            mentor_id: mentor,
            name: "Konsultasi",
            duration_min: 60,
            price: 75005,
          },
        ]),
      () =>
        db.from("mentor_slots").insert(
          slots.map((id, i) => ({
            id,
            mentor_id: mentor,
            starts_at: new Date(Date.now() + (i + 1) * 864e5).toISOString(),
          })),
        ),
      // 9 sessions (5 paid, 4 done). Waiting and cancelled bookings don't count.
      () => history("paid", 5),
      () => history("done", 4),
      () => history("pending_payment", 2),
      () => history("cancelled", 2),
    ];
    for (const step of steps) {
      const { error } = await step();
      if (error) throw new Error(error.message);
    }
  });

  afterAll(async () => {
    await admin().from("bookings").delete().eq("mentor_id", mentor);
    await admin().from("mentors").delete().eq("id", mentor);
    await deleteCompetition(competitionId);
    await deleteStudents();
  });

  it("charges 15% one session below the threshold", async () => {
    expect(await rate()).toBe(0.15);
    const { data: id, error } = await member.db.rpc("create_booking", {
      p_team: team.teamId,
      p_service: service,
      p_slot: slots[0]!,
    });
    expect(error).toBeNull();
    firstBooking = id!;
    expect(await split(firstBooking)).toEqual({
      price: 75001,
      platform_fee: 11250,
      mentor_share: 63751,
    });
  });

  it("charges 10% at exactly the threshold, rounded so fee and share still add up to price", async () => {
    const { error: insertError } = await history("done", 1);
    expect(insertError).toBeNull();
    expect(await rate()).toBe(0.1);

    const { data: id, error } = await member.db.rpc("create_booking", {
      p_team: team.teamId,
      p_service: halfService,
      p_slot: slots[1]!,
    });
    expect(error).toBeNull();
    const row = await split(id!);
    expect(row).toEqual({ price: 75005, platform_fee: 7501, mentor_share: 67504 });
    expect(row!.platform_fee + row!.mentor_share).toBe(row!.price);
  });

  it("keeps the split existing bookings were stored with", async () => {
    // The waiting 15% booking stays 15%, also when the double-click path returns it again.
    const again = await member.db.rpc("create_booking", {
      p_team: team.teamId,
      p_service: service,
      p_slot: slots[0]!,
    });
    expect(again.data).toBe(firstBooking);
    expect(await split(firstBooking)).toEqual({
      price: 75001,
      platform_fee: 11250,
      mentor_share: 63751,
    });

    // The 20% history rows are untouched.
    const { data: old } = await admin()
      .from("bookings")
      .select("platform_fee, mentor_share")
      .eq("mentor_id", mentor)
      .is("slot_id", null);
    expect(old).toHaveLength(14);
    expect(old!.every((b) => b.platform_fee === 15000 && b.mentor_share === 60000)).toBe(true);
  });

  it("is not callable by students directly", async () => {
    const { error } = await member.db.rpc("mentor_fee_rate", { p_mentor: mentor });
    expect(error).not.toBeNull();
  });
});
