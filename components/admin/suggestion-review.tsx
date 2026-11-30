"use client";

import { Check, ExternalLink, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { reviewSuggestion } from "@/app/(app)/admin/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { SectionLabel } from "@/components/ui/section-label";

interface SuggestionReviewProps {
  id: string;
  authorName: string;
  authorUsername: string | null;
  officialUrl: string | null;
  guidebookUrl: string | null;
}

/** Verify a student's competition suggestion: publish it, or reject it with a note. */
export function SuggestionReview({
  id,
  authorName,
  authorUsername,
  officialUrl,
  guidebookUrl,
}: SuggestionReviewProps) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  function decide(approve: boolean) {
    startTransition(async () => {
      const res = await reviewSuggestion({ id, approve, note });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(approve ? "Lomba sudah tampil di halaman Lomba." : "Usulan ditolak.");
      router.refresh();
    });
  }

  const link = (href: string, label: string) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="tap-target inline-flex items-center gap-1 text-sm text-primary hover:underline"
    >
      {label}
      <ExternalLink aria-hidden size={14} strokeWidth={1.75} />
    </a>
  );

  return (
    <Card padding="lg" className="flex flex-col gap-4 border-warning max-sm:px-4">
      <div className="flex flex-col gap-1">
        <SectionLabel>Usulan mahasiswa</SectionLabel>
        <p className="text-sm text-ink-2">
          Diusulkan oleh{" "}
          {authorUsername ? (
            <Link href={`/u/${authorUsername}`} className="font-medium text-ink hover:underline">
              {authorName}
            </Link>
          ) : (
            <span className="font-medium text-ink">{authorName}</span>
          )}
          . Cek tautannya, rapikan data di bawah, unggah guidebook kalau ada, lalu tampilkan.
        </p>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {officialUrl && link(officialUrl, "Tautan resmi")}
        {guidebookUrl && link(guidebookUrl, "Guidebook dari pengusul")}
      </div>
      <Field
        id="review-note"
        label="Catatan untuk pengusul"
        hint="Ditampilkan kalau ditolak"
        optional
      >
        <Textarea
          id="review-note"
          rows={2}
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="danger" disabled={pending} onClick={() => decide(false)}>
          <X aria-hidden size={16} strokeWidth={1.75} />
          Tolak
        </Button>
        <Button variant="accent" disabled={pending} onClick={() => decide(true)}>
          <Check aria-hidden size={16} strokeWidth={1.75} />
          Terima dan tampilkan
        </Button>
      </div>
    </Card>
  );
}
