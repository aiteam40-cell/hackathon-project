"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { HandHelping } from "lucide-react";
import { toast } from "sonner";
import { volunteerRegisterSchema } from "@/lib/schemas";
import { CERTIFICATIONS, SERVICE_AREAS, SKILLS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import type { z } from "zod";

type F = z.input<typeof volunteerRegisterSchema>;

export default function Register() {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  const { register, handleSubmit, control, formState: { errors } } = useForm<F>({ resolver: zodResolver(volunteerRegisterSchema), defaultValues: { name: "", email: "", phone: "", skills: [], certifications: [], serviceArea: SERVICE_AREAS[0], availability: "available", emergencyContact: "" } });
  const submit = handleSubmit(async (v) => { setBusy(true); try { await api("/api/volunteer/register", { body: v }); toast.success("Welcome to Sentinel! Your profile awaits verification."); router.push("/volunteer"); } catch (e) { toast.error((e as Error).message); setBusy(false); } });
  const chips = (name: "skills" | "certifications", list: string[]) => (
    <Controller control={control} name={name} render={({ field }) => (<div className="flex flex-wrap gap-1.5">{list.map((x) => { const on = (field.value as string[]).includes(x); return <button type="button" key={x} aria-pressed={on} onClick={() => field.onChange(on ? (field.value as string[]).filter((y) => y !== x) : [...(field.value as string[]), x])} className={cn("rounded-md border px-2.5 py-1.5 text-xs transition active:scale-[.96]", on ? "border-brand bg-brand/10" : "border-line text-muted hover:text-fg")}>{x}</button>; })}</div>)} />
  );
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 pb-24">
      <span className="mb-3 grid h-11 w-11 place-items-center rounded-lg bg-ok/15 text-ok"><HandHelping className="h-6 w-6" /></span>
      <h1 className="text-3xl font-bold tracking-tight">Volunteer registration</h1><p className="mt-1 text-sm text-muted">Offer your skills during emergencies. Contact details are visible only to authorised dispatchers; your exact location is never shared.</p>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Full name" error={errors.name?.message}><Input {...register("name")} autoComplete="name" /></Field><Field label="Email" error={errors.email?.message}><Input type="email" {...register("email")} autoComplete="email" /></Field>
          <Field label="Phone" error={errors.phone?.message}><Input type="tel" {...register("phone")} autoComplete="tel" /></Field><Field label="Service area"><Select {...register("serviceArea")}>{SERVICE_AREAS.map((a) => <option key={a}>{a}</option>)}</Select></Field></div>
        <div><p className="mb-1.5 text-xs font-medium text-muted">Skills</p>{chips("skills", SKILLS)}{errors.skills && <p role="alert" className="mt-1 text-[11px] text-crit">{errors.skills.message}</p>}</div>
        <div><p className="mb-1.5 text-xs font-medium text-muted">Certifications <span className="text-muted/70">(staff verify these before high-risk tasks are shown)</span></p>{chips("certifications", CERTIFICATIONS)}</div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Availability"><Select {...register("availability")}><option value="available">Available now</option><option value="unavailable">Not available yet</option></Select></Field><Field label="Emergency contact (name & phone)" error={errors.emergencyContact?.message}><Input {...register("emergencyContact")} /></Field></div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Register as volunteer</Button>
      </form>
    </main>
  );
}
