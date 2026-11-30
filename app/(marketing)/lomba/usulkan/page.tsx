import { ArrowLeft, Inbox } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SuggestCompetitionForm } from "@/components/competition/suggest-form";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionLabel } from "@/components/ui/section-label";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { loadMySuggestions, type MySuggestion } from "@/lib/competitions/queries";
import { formatDate } from "@/lib/format/date";
import { loadViewer } from "@/lib/profile/queries";

export const metadata: Metadata = { title: "Usulkan lomba" };

const STATUS: Record<MySuggestion["status"], { label: string; tone: StatusTone }> = {
  pending: { label: "Menunggu verifikasi", tone: "warning" },
  approved: { label: "Sudah tampil", tone: "success" },
  rejected: { label: "Ditolak", tone: "danger" },
};

/** A student suggests a competition we missed; it shows on /lomba once an admin verifies it. */
export default async function SuggestCompetitionPage() {
  const viewer = await loadViewer();
  if (!viewer) redirect(`/masuk?next=${encodeURIComponent("/lomba/usulkan")}`);
  const suggestions = await loadMySuggestions();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <Link
        href="/lomba"
        className="tap-target inline-flex items-center gap-1.5 self-start text-sm font-medium text-ink-2 hover:text-ink"
      >
        <ArrowLeft aria-hidden size={16} strokeWidth={1.75} />
        Semua lomba
      </Link>
      <header className="flex flex-col gap-1">
        <SectionLabel>Lomba</SectionLabel>
        <h1 className="text-2xl font-semibold text-ink-strong">Usulkan lomba yang belum ada</h1>
        <p className="max-w-2xl text-ink-2">
          Tim Recomp mengecek usulanmu dulu. Setelah tampil di halaman Lomba, kamu bisa menandai
          Tertarik, membentuk tim, dan membaca ringkasan guidebook-nya.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <Card padding="lg" className="max-sm:px-4">
          <SuggestCompetitionForm />
        </Card>

        <Card padding="lg" className="flex flex-col gap-4 max-sm:px-4">
          <SectionLabel>Usulan kamu</SectionLabel>
          {suggestions.length === 0 ? (
            <EmptyState icon={Inbox} title="Belum ada usulan" />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {suggestions.map((s) => (
                <li key={s.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                  {s.status === "approved" ? (
                    <Link
                      href={`/lomba/${s.slug}`}
                      className="tap-target font-medium text-ink-strong hover:underline"
                    >
                      {s.name}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink-strong">{s.name}</span>
                  )}
                  <span className="text-[13px] text-ink-3">
                    {s.organizer} · {formatDate(s.createdAt.slice(0, 10))}
                  </span>
                  <StatusBadge tone={STATUS[s.status].tone} className="self-start">
                    {STATUS[s.status].label}
                  </StatusBadge>
                  {s.status === "rejected" && s.reviewNote && (
                    <p className="text-[13px] text-ink-2">{s.reviewNote}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}
