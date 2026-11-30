"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { suggestCompetition } from "@/app/(marketing)/lomba/actions";
import { Button } from "@/components/ui/button";
import { Field, fieldDescribedBy } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { issuesToFields } from "@/lib/action-result";
import { COMP_CATEGORIES, COMP_CATEGORY_LABELS } from "@/lib/constants";
import {
  suggestCompetitionSchema,
  type SuggestCompetitionInput,
} from "@/lib/validation/suggestion";

type Values = Omit<SuggestCompetitionInput, "teamMin" | "teamMax"> & {
  teamMin: number;
  teamMax: number;
};

const EMPTY: Values = {
  name: "",
  organizer: "",
  category: "hackathon",
  description: "",
  registrationDeadline: "",
  eventDate: "",
  teamMin: 1,
  teamMax: 4,
  officialUrl: "",
  guidebookUrl: "",
};

/** A student's suggestion for a competition we haven't listed; an admin verifies it first. */
export function SuggestCompetitionForm() {
  const router = useRouter();
  const [v, setV] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setV((s) => ({ ...s, [key]: value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = suggestCompetitionSchema.safeParse(v);
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      return;
    }
    setErrors({});
    startTransition(async () => {
      const res = await suggestCompetition(v);
      if (!res.ok) {
        setErrors(res.error.fields ?? {});
        toast.error(res.error.message);
        return;
      }
      toast.success("Usulan terkirim. Kami cek dulu sebelum lombanya tampil.");
      setV(EMPTY);
      router.refresh();
    });
  }

  const text = (
    key: "name" | "organizer" | "officialUrl" | "guidebookUrl",
    label: string,
    hint?: string,
  ) => (
    <Field id={key} label={label} hint={hint} error={errors[key]} optional={key === "guidebookUrl"}>
      <Input
        id={key}
        value={(v[key] as string | null | undefined) ?? ""}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={!!errors[key]}
        aria-describedby={fieldDescribedBy(key, hint, errors[key])}
      />
    </Field>
  );
  const date = (key: "registrationDeadline" | "eventDate", label: string) => (
    <Field id={key} label={label} error={errors[key]} optional>
      <Input
        id={key}
        type="date"
        value={v[key] ?? ""}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={!!errors[key]}
      />
    </Field>
  );
  const size = (key: "teamMin" | "teamMax", label: string) => (
    <Field id={key} label={label} error={errors[key]}>
      <Input
        id={key}
        type="number"
        min={1}
        max={10}
        className="font-mono"
        value={Number.isNaN(v[key]) ? "" : v[key]}
        onChange={(e) => set(key, e.target.valueAsNumber)}
        aria-invalid={!!errors[key]}
      />
    </Field>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("name", "Nama lomba")}
        {text("organizer", "Penyelenggara")}
        {date("registrationDeadline", "Batas pendaftaran")}
        {date("eventDate", "Tanggal acara")}
        {size("teamMin", "Minimal anggota tim")}
        {size("teamMax", "Maksimal anggota tim")}
      </div>
      <Field id="category" label="Kategori" error={errors.category}>
        <Select
          id="category"
          value={v.category}
          onChange={(e) => set("category", e.target.value as Values["category"])}
        >
          {COMP_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {COMP_CATEGORY_LABELS[c]}
            </option>
          ))}
        </Select>
      </Field>
      {text("officialUrl", "Tautan resmi", "Website atau postingan resmi, diawali https://")}
      {text("guidebookUrl", "Tautan guidebook", "Misalnya Google Drive, diawali https://")}
      <Field id="description" label="Deskripsi singkat" error={errors.description} optional>
        <Textarea
          id="description"
          rows={3}
          value={v.description ?? ""}
          onChange={(e) => set("description", e.target.value)}
        />
      </Field>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        className="self-end"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Mengirim…" : "Kirim usulan"}
      </Button>
    </form>
  );
}
