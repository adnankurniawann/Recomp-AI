"use client";

import { Star } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { submitTeammateReview } from "@/app/(app)/tim/actions";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { RoleKey } from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface ReviewableMember {
  profileId: string;
  fullName: string;
  avatarUrl: string | null;
  roleName: string;
  colorKey: RoleKey;
  saved: { rating: number; comment: string | null } | null;
}

/** Rate each teammate after the competition; the ratings feed later rankings. */
export function TeammateReviews({
  teamId,
  members,
}: {
  teamId: string;
  members: ReviewableMember[];
}) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {members.map((m) => (
        <ReviewRow key={m.profileId} teamId={teamId} member={m} />
      ))}
    </ul>
  );
}

function ReviewRow({ teamId, member: m }: { teamId: string; member: ReviewableMember }) {
  const [rating, setRating] = useState(m.saved?.rating ?? 0);
  const [comment, setComment] = useState(m.saved?.comment ?? "");
  const [saved, setSaved] = useState(m.saved);
  const [pending, startTransition] = useTransition();
  const dirty = rating !== (saved?.rating ?? 0) || comment.trim() !== (saved?.comment ?? "");

  function save() {
    startTransition(async () => {
      const res = await submitTeammateReview({
        teamId,
        revieweeId: m.profileId,
        rating,
        comment,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setSaved({ rating, comment: comment.trim() || null });
      toast.success(`Ulasan untuk ${m.fullName} tersimpan.`);
    });
  }

  const groupId = `rating-${m.profileId}`;
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-center gap-3 sm:w-56">
        <Avatar name={m.fullName} src={m.avatarUrl} size={36} colorKey={m.colorKey} />
        <div className="flex min-w-0 flex-col">
          <span id={groupId} className="truncate text-sm font-medium text-ink-strong">
            {m.fullName}
          </span>
          <span className="text-[13px] text-ink-3">{m.roleName}</span>
        </div>
      </div>
      <div role="radiogroup" aria-labelledby={groupId} className="flex items-center">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} bintang`}
            onClick={() => setRating(n)}
            className="tap-target grid size-9 place-items-center rounded-md text-ink-3 hover:text-warning focus-visible:ring-3 focus-visible:ring-primary-200 focus-visible:outline-none"
          >
            <Star
              aria-hidden
              size={20}
              strokeWidth={1.75}
              className={cn(n <= rating && "fill-warning text-warning")}
            />
          </button>
        ))}
      </div>
      <Input
        aria-label={`Komentar untuk ${m.fullName}`}
        placeholder="Komentar singkat (opsional)"
        maxLength={300}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        className="sm:flex-1"
      />
      <Button
        size="sm"
        disabled={pending || rating === 0 || !dirty}
        aria-busy={pending}
        onClick={save}
        className="self-end sm:self-auto"
      >
        {pending ? "Menyimpan…" : saved ? "Perbarui" : "Simpan"}
      </Button>
    </li>
  );
}
