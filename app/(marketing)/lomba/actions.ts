"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, failFromDb, failValidation, ok, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation/common";
import {
  suggestCompetitionSchema,
  suggestionSlug,
  type SuggestCompetitionInput,
} from "@/lib/validation/suggestion";

const MAX_PENDING_SUGGESTIONS = 5;

/**
 * A student suggests a competition we haven't listed. It stays hidden ("Menunggu verifikasi")
 * until an admin publishes it from /admin/lomba. RLS (migration 0018) enforces the same limits.
 */
export async function suggestCompetition(
  input: SuggestCompetitionInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = suggestCompetitionSchema.safeParse(input);
  if (!parsed.success) return failValidation(parsed.error.issues);

  const supabase = await createClient();
  const { data: profileId } = await supabase.rpc("current_profile_id");
  if (!profileId) return fail("AUTH_REQUIRED");

  const { count, error: countError } = await supabase
    .from("competitions")
    .select("id", { count: "exact", head: true })
    .eq("created_by", profileId)
    .eq("submission_status", "pending");
  if (countError) return failFromDb(countError);
  if ((count ?? 0) >= MAX_PENDING_SUGGESTIONS) return fail("TOO_MANY_SUGGESTIONS");

  const c = parsed.data;
  const { data, error } = await supabase
    .from("competitions")
    .insert({
      slug: suggestionSlug(c.name, crypto.randomUUID().slice(0, 6)),
      name: c.name,
      organizer: c.organizer,
      category: c.category,
      description: c.description,
      registration_deadline: c.registrationDeadline,
      event_date: c.eventDate,
      team_min: c.teamMin,
      team_max: c.teamMax,
      official_url: c.officialUrl,
      suggested_guidebook_url: c.guidebookUrl,
      is_published: false,
      submission_status: "pending",
      created_by: profileId,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[suggest competition]", error?.code, error?.message);
    return error ? failFromDb(error) : fail("UNKNOWN");
  }

  revalidatePath("/lomba/usulkan");
  revalidatePath("/admin/lomba", "layout");
  return ok({ id: data.id });
}

/**
 * Mark or unmark a competition as "Tertarik" (F-CMP-03). Only interested students reach that
 * competition's ranking. Returns the new state and the fresh interest count.
 */
export async function toggleInterest(
  competitionId: string,
): Promise<ActionResult<{ interested: boolean; count: number }>> {
  const parsed = z.object({ competitionId: uuid }).safeParse({ competitionId });
  if (!parsed.success) return fail("VALIDATION");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("AUTH_REQUIRED");

  const { data: profileId } = await supabase.rpc("current_profile_id");
  if (!profileId) return fail("AUTH_REQUIRED");

  const { data: existing, error: readError } = await supabase
    .from("competition_interests")
    .select("competition_id")
    .eq("profile_id", profileId)
    .eq("competition_id", competitionId)
    .maybeSingle();
  if (readError) return failFromDb(readError);

  let interested: boolean;
  if (existing) {
    const { error } = await supabase
      .from("competition_interests")
      .delete()
      .eq("profile_id", profileId)
      .eq("competition_id", competitionId);
    if (error) return failFromDb(error);
    interested = false;
  } else {
    const { error } = await supabase
      .from("competition_interests")
      .insert({ profile_id: profileId, competition_id: competitionId });
    // 23505: a double click already inserted it, which is the state the student wanted.
    if (error && error.code !== "23505") return failFromDb(error);
    interested = true;
  }

  const { count, error: countError } = await supabase
    .from("competition_interests")
    .select("profile_id", { count: "exact", head: true })
    .eq("competition_id", competitionId);
  if (countError) return failFromDb(countError);

  revalidatePath("/lomba", "layout");
  return ok({ interested, count: count ?? 0 });
}
