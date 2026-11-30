import { Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CompetitionCard } from "@/components/competition/competition-card";
import { CompetitionFilters } from "@/components/competition/competition-filters";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionLabel } from "@/components/ui/section-label";
import { filterCompetitions, parseFilters } from "@/lib/competitions/filter";
import { loadCompetitions, loadInterestedIds } from "@/lib/competitions/queries";
import { todayIso } from "@/lib/format/date";
import { loadViewer } from "@/lib/profile/queries";

export const metadata: Metadata = { title: "Lomba" };

export default async function CompetitionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseFilters(await searchParams);
  const today = todayIso();
  const [all, interestedIds, viewer] = await Promise.all([
    loadCompetitions(),
    loadInterestedIds(),
    loadViewer(),
  ]);
  const list = filterCompetitions(all, filters, today);
  const filtered = Object.values(filters).some(Boolean);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <SectionLabel>Lomba</SectionLabel>
          <h1 className="text-2xl font-semibold text-ink-strong">
            Temukan lomba dan tandai yang ingin kamu ikuti
          </h1>
        </div>
        {/* Signed-out visitors land on sign-in first, then come back to the form. */}
        <Link href="/lomba/usulkan" className={buttonClasses("secondary", "md", "self-start")}>
          <Plus aria-hidden size={16} strokeWidth={1.75} />
          Usulkan lomba
        </Link>
      </header>

      {/* useSearchParams needs a Suspense boundary on a dynamic page. */}
      <Suspense>
        <CompetitionFilters />
      </Suspense>

      {list.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={
            filtered
              ? "Belum ada lomba yang cocok dengan filter ini"
              : "Belum ada lomba yang dibuka"
          }
          body={filtered ? "Coba ganti kategori atau hapus kata kunci." : undefined}
          action={
            filtered && (
              <Link href="/lomba" className={buttonClasses("secondary")}>
                Hapus semua filter
              </Link>
            )
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <li key={c.id} className="flex">
              <CompetitionCard
                c={c}
                today={today}
                interested={interestedIds.has(c.id)}
                signedIn={!!viewer}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
