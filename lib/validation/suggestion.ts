import { z } from "zod";
import { HTTPS_URL_MESSAGE, isHttpsUrl, optionalHttpsUrl } from "./common";
import { competitionFields, TEAM_SIZE_ORDER_ERROR, teamSizeInOrder } from "./admin";

// A student's suggestion for a competition we haven't listed. Same fields as the admin form minus
// slug and flags; the official link is required so an admin can verify it.
export const suggestCompetitionSchema = competitionFields
  .pick({
    name: true,
    organizer: true,
    category: true,
    description: true,
    registrationDeadline: true,
    eventDate: true,
    teamMin: true,
    teamMax: true,
  })
  .extend({
    officialUrl: z
      .string("Tautan resmi wajib diisi")
      .trim()
      .min(1, "Tautan resmi wajib diisi")
      .max(500, "Tautan maksimal 500 karakter")
      .refine(isHttpsUrl, HTTPS_URL_MESSAGE),
    guidebookUrl: optionalHttpsUrl,
  })
  .refine(teamSizeInOrder, TEAM_SIZE_ORDER_ERROR);
export type SuggestCompetitionInput = z.input<typeof suggestCompetitionSchema>;

/** Lowercase, dash-joined, at most 50 characters, plus a random suffix so two suggestions never clash. */
export function suggestionSlug(name: string, suffix: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
  return `${base || "lomba"}-${suffix}`;
}
