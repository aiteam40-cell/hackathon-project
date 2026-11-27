"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { animate, motion, useInView, useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Brain, EyeOff, GitMerge, HandHelping, LayoutDashboard, Map as MapIcon, Phone, Radar, Search, Siren, Truck } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { EmergencyNotice } from "@/components/public/PublicHeader";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Icon } from "@/lib/icons";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";
import type { Key } from "@/lib/i18n";

const ease = [0.22, 1, 0.36, 1] as const;
const reveal = { hidden: { opacity: 0, y: 28 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } } };

function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return <motion.div className={className} variants={reveal} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-80px" }} transition={{ delay }}>{children}</motion.div>;
}

function Counter({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const c = animate(0, to, { duration: 1.4, ease: "easeOut", onUpdate: (v) => { el.textContent = Math.round(v) + suffix; } });
    return () => c.stop();
  }, [inView, to, suffix]);
  return <span ref={ref}>0{suffix}</span>;
}

function Headline({ a, b }: { a: string; b: string }) {
  const words = (s: string) => s.split(" ");
  let i = 0;
  const w = (s: string, cls?: string) => words(s).map((x) => (
    <span key={`${s}-${i}`} className="inline-block overflow-hidden align-bottom pb-[0.22em] -mb-[0.22em]">
      <motion.span className={`inline-block ${cls ?? ""}`} initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, ease, delay: 0.15 + i++ * 0.07 }}>{x}&nbsp;</motion.span>
    </span>
  ));
  return <h1 className="max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl lg:text-[64px]">{w(a)}<br className="hidden sm:block" />{w(b, "text-gradient")}</h1>;
}

const BLIPS = [
  { x: "62%", y: "24%", c: "#FF4757" }, { x: "28%", y: "40%", c: "#FF8A3D" }, { x: "70%", y: "62%", c: "#4389FF" },
  { x: "44%", y: "72%", c: "#25C995" }, { x: "20%", y: "68%", c: "#FFB547" }, { x: "54%", y: "46%", c: "#A78BFA" },
];

function RadarArt() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[440px]" aria-hidden>
      <div className="absolute inset-0 rounded-full border border-fg/10 bg-[radial-gradient(circle,rgba(67,137,255,.10),transparent_70%)]" />
      {[0.72, 0.46, 0.22].map((s) => <div key={s} className="absolute rounded-full border border-fg/10" style={{ inset: `${(1 - s) * 50}%` }} />)}
      <div className="absolute left-1/2 top-0 h-full w-px bg-fg/8" /><div className="absolute left-0 top-1/2 h-px w-full bg-fg/8" />
      <div className="radar-sweep absolute inset-0 rounded-full" />
      {BLIPS.map((b, i) => <span key={i} className="blip absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: b.x, top: b.y, background: b.c, animationDelay: `${i * 0.4}s`, boxShadow: `0 0 18px ${b.c}` }} />)}
      <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gradient-to-br from-brand to-[#2358c9] shadow-[0_0_40px_rgba(67,137,255,.6)]"><Siren className="h-6 w-6 text-white" /></span>
    </div>
  );
}

function FloatCard({ className, children, y }: { className: string; children: React.ReactNode; y: ReturnType<typeof useTransform<number, number>> }) {
  return <motion.div style={{ y }} className={`absolute hidden rounded-xl border border-line bg-card/90 p-3 shadow-2xl backdrop-blur lg:block ${className}`}><div className="float-slow">{children}</div></motion.div>;
}

function Spotlight({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`spotlight ${className ?? ""}`} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); }}>{children}</div>
  );
}

const FEATURES: { icon: typeof Brain; k: 1 | 2 | 3 | 4 | 5 | 6; span: string; tint: string }[] = [
  { icon: Brain, k: 1, span: "md:col-span-2", tint: "#4389FF" }, { icon: GitMerge, k: 2, span: "", tint: "#A78BFA" }, { icon: Truck, k: 3, span: "", tint: "#FFB547" },
  { icon: MapIcon, k: 4, span: "", tint: "#25C995" }, { icon: HandHelping, k: 5, span: "", tint: "#FF8A3D" }, { icon: EyeOff, k: 6, span: "md:col-span-3 lg:col-span-1", tint: "#E879F9" },
];

export function Landing() {
  const { t } = useT();
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });
  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress: heroP } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const y1 = useTransform(heroP, [0, 1], [0, -90]); const y2 = useTransform(heroP, [0, 1], [0, 70]); const radarY = useTransform(heroP, [0, 1], [0, 60]);
  const steps = useRef<HTMLDivElement>(null);
  const { scrollYProgress: stepP } = useScroll({ target: steps, offset: ["start 70%", "end 60%"] });
  const preview = useRef<HTMLDivElement>(null);

  // GSAP ScrollTrigger: dashboard preview tilts flat and scales up as it scrolls into view.
  useEffect(() => {
    if (!preview.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo("[data-preview]", { rotateX: 22, scale: 0.88, opacity: 0.4, transformPerspective: 1200, transformOrigin: "50% 0%" },
        { rotateX: 0, scale: 1, opacity: 1, ease: "none", scrollTrigger: { trigger: preview.current, start: "top 90%", end: "top 25%", scrub: 0.6 } });
      gsap.from("[data-preview-item]", { opacity: 0, y: 18, stagger: 0.08, duration: 0.5, scrollTrigger: { trigger: preview.current, start: "top 55%", once: true } });
    }, preview);
    return () => ctx.revert();
  }, []);

  const stats: { n: number; k: Key; suffix?: string }[] = [{ n: 4, k: "stat.levels" }, { n: 8, k: "stat.cats" }, { n: 5, k: "stat.roles" }, { n: 5, k: "stat.langs" }];
  const marquee = [...CATEGORY_KEYS, ...CATEGORY_KEYS];

  return (
    <main className="overflow-x-clip">
      <motion.div className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-gradient-to-r from-brand via-[#a78bfa] to-crit" style={{ scaleX: bar }} />

      {/* HERO */}
      <section ref={hero} className="relative border-b border-line">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_50%_at_80%_5%,rgba(255,170,110,.22),transparent),radial-gradient(50%_45%_at_5%_85%,rgba(37,99,235,.12),transparent)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:pb-28">
          <div>
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-bg2/80 px-3 py-1 font-mono text-[11px] text-muted"><Radar className="h-3.5 w-3.5 text-brand" />{t("hero.badge")}</motion.p>
            <Headline a={t("hero.t1")} b={t("hero.t2")} />
            <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.6 }} className="mt-6 max-w-xl text-base text-muted sm:text-lg">{t("hero.body")}</motion.p>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85, duration: 0.6 }} className="mt-8 flex flex-wrap gap-3">
              <Link href="/report" className="inline-flex h-12 items-center gap-2 rounded-lg bg-crit px-6 font-medium text-white shadow-[0_10px_30px_-8px_rgba(255,71,87,.75)] transition hover:-translate-y-0.5 active:scale-[.96]"><Siren className="h-5 w-5" />{t("hero.report")}</Link>
              <Link href="/track" className="inline-flex h-12 items-center gap-2 rounded-lg border border-line bg-bg2/60 px-6 font-medium transition hover:-translate-y-0.5 hover:bg-fg/5 active:scale-[.96]"><Search className="h-5 w-5" />{t("hero.track")}</Link>
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.05 }} className="mt-7 max-w-xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 inline-flex items-center gap-1.5 text-sm font-medium"><Phone className="h-4 w-4 text-crit" />{t("call.now")}</span>
                {([["112", "call.112"], ["100", "call.100"], ["101", "call.101"], ["108", "call.108"]] as const).map(([n, k]) => (
                  <a key={n} href={`tel:${n}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-sm shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-crit/40 active:scale-[.96]"><b className="font-mono text-crit">{n}</b><span className="text-muted">{t(k)}</span></a>
                ))}
              </div>
              <EmergencyNotice />
            </motion.div>
          </div>
          <motion.div style={{ y: radarY }} className="relative">
            <RadarArt />
            <FloatCard y={y1} className="-left-6 top-6 w-52"><p className="font-mono text-[10px] text-crit">P0 · CRITICAL</p><p className="mt-0.5 text-xs font-medium">Fire · Peenya</p><p className="text-[10px] text-muted">DEMO DATA</p></FloatCard>
            <FloatCard y={y2} className="-right-4 bottom-10 w-52"><p className="font-mono text-[10px] text-ok">AMB-04 · EN ROUTE</p><p className="mt-0.5 text-xs font-medium">ETA ~6 min</p><p className="text-[10px] text-muted">Simulated</p></FloatCard>
          </motion.div>
        </div>
      </section>

      {/* QUICK ACTIONS */}
      <section className="relative z-10 mx-auto -mt-10 max-w-6xl px-4">
        <Reveal>
          <p className="mb-3 text-sm font-semibold">{t("qa.title")}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {([
              { href: "/report", icon: Siren, c: "var(--c-crit)", t: t("hero.report"), d: t("qa.report.d") },
              { href: "/track", icon: Search, c: "var(--c-brand)", t: t("hero.track"), d: t("qa.track.d") },
              { href: "/volunteer/register", icon: HandHelping, c: "var(--c-ok)", t: t("qa.vol"), d: t("qa.vol.d") },
              { href: "/login", icon: LayoutDashboard, c: "#7c5cf0", t: t("hero.command"), d: t("qa.staff.d") },
            ]).map((a) => (
              <Link key={a.href} href={a.href} className="group flex items-start gap-3 rounded-2xl border border-line bg-card p-4 shadow-[var(--shadow-card)] transition duration-200 hover:-translate-y-1 hover:border-fg/20 active:scale-[.98]">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${a.c} 14%, transparent)`, color: a.c }}><a.icon className="h-5 w-5" /></span>
                <span className="min-w-0"><span className="flex items-center gap-1 font-semibold">{a.t}<ArrowRight className="h-4 w-4 opacity-0 transition group-hover:translate-x-1 group-hover:opacity-60" /></span><span className="mt-0.5 block text-sm text-muted">{a.d}</span></span>
              </Link>
            ))}
          </div>
        </Reveal>
      </section>

      {/* CATEGORY MARQUEE */}
      <section className="mt-14 border-y border-line bg-bg2/70 py-4 [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]" aria-hidden>
        <div className="marquee-track flex gap-3">
          {marquee.map((k, i) => (
            <span key={i} className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-card px-4 py-2 text-sm text-muted"><span style={{ color: CATEGORIES[k].color }}><Icon name={CATEGORIES[k].icon} className="h-4 w-4" /></span>{t(`cat.${k}` as const)}</span>
          ))}
        </div>
      </section>

      {/* STATS */}
      <section className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden px-4 py-14 lg:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={s.k} delay={i * 0.08} className="px-2 py-4 text-center">
            <p className="font-mono text-5xl font-bold tracking-tight text-gradient sm:text-6xl"><Counter to={s.n} suffix={s.suffix} /></p>
            <p className="mx-auto mt-2 max-w-[14rem] text-sm text-muted">{t(s.k)}</p>
          </Reveal>
        ))}
      </section>

      {/* HOW IT WORKS */}
      <section className="border-y border-line bg-bg2/50 py-20">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 lg:grid-cols-[360px_1fr]">
          <Reveal className="lg:sticky lg:top-28 lg:self-start">
            <p className="font-mono text-xs uppercase tracking-widest text-brand">{t("how.tag")}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t("how.title")}</h2>
            <p className="mt-3 text-muted">{t("how.sub")}</p>
          </Reveal>
          <div ref={steps} className="relative pl-10 sm:pl-14">
            <div className="absolute bottom-2 left-[15px] top-2 w-px bg-fg/10 sm:left-[23px]" />
            <motion.div className="absolute bottom-2 left-[15px] top-2 w-px origin-top bg-gradient-to-b from-brand via-[#a78bfa] to-crit sm:left-[23px]" style={{ scaleY: stepP }} />
            {([1, 2, 3, 4] as const).map((n) => (
              <Reveal key={n} className="relative pb-12 last:pb-0">
                <span className="absolute -left-10 top-0 grid h-8 w-8 place-items-center rounded-full border border-brand/40 bg-bg font-mono text-sm font-bold text-brand shadow-[0_0_20px_rgba(67,137,255,.35)] sm:-left-14 sm:h-12 sm:w-12 sm:text-lg">{n}</span>
                <h3 className="text-xl font-semibold">{t(`how.${n}.t` as const)}</h3>
                <p className="mt-2 max-w-lg text-muted">{t(`how.${n}.b` as const)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <Reveal><p className="font-mono text-xs uppercase tracking-widest text-brand">{t("feat.tag")}</p><h2 className="mt-3 max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">{t("feat.title")}</h2></Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.k} delay={i * 0.06} className={f.span}>
              <Spotlight className="h-full rounded-2xl border border-line bg-card p-6 transition duration-300 hover:-translate-y-1 hover:border-fg/20">
                <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl" style={{ background: `${f.tint}1f`, color: f.tint }}><f.icon className="h-5 w-5" /></span>
                <h3 className="text-lg font-semibold">{t(`feat.${f.k}.t` as const)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{t(`feat.${f.k}.b` as const)}</p>
              </Spotlight>
            </Reveal>
          ))}
        </div>
      </section>

      {/* DASHBOARD PREVIEW */}
      <section ref={preview} className="relative border-t border-line bg-bg2/40 py-20">
        <div className="mx-auto max-w-6xl px-4">
          <Reveal className="mx-auto max-w-2xl text-center"><p className="font-mono text-xs uppercase tracking-widest text-brand">{t("prev.tag")}</p><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t("prev.title")}</h2><p className="mt-3 text-muted">{t("prev.body")}</p></Reveal>
          <div className="mt-12 [perspective:1200px]">
            <div data-preview className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-line bg-card shadow-[0_40px_100px_-40px_rgba(37,99,235,.35)]">
              <div className="flex items-center gap-1.5 border-b border-line px-4 py-3"><i className="h-2.5 w-2.5 rounded-full bg-crit/70" /><i className="h-2.5 w-2.5 rounded-full bg-warn/70" /><i className="h-2.5 w-2.5 rounded-full bg-ok/70" /><span className="ml-3 font-mono text-[10px] text-muted">{t("prev.sample")}</span></div>
              <div className="grid gap-3 p-4 sm:grid-cols-3">
                {[{ l: t("prev.active"), n: 18, c: "#4389FF" }, { l: t("prev.critical"), n: 4, c: "#FF4757" }, { l: t("prev.resp"), n: 10, c: "#25C995" }].map((m) => (
                  <div key={m.l} data-preview-item className="rounded-xl border border-line bg-bg2 p-4"><p className="text-xs text-muted">{m.l}</p><p className="mt-1 font-mono text-3xl font-bold" style={{ color: m.c }}><Counter to={m.n} /></p></div>
                ))}
              </div>
              <div className="grid gap-3 p-4 pt-0 md:grid-cols-[1.4fr_1fr]">
                <div data-preview-item className="relative h-48 overflow-hidden rounded-xl border border-line bg-bg2 [background-image:linear-gradient(rgba(255,255,255,.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.04)_1px,transparent_1px)] [background-size:28px_28px]">
                  {BLIPS.map((b, i) => <span key={i} className="blip absolute h-2.5 w-2.5 rounded-full" style={{ left: b.x, top: b.y, background: b.c, animationDelay: `${i * 0.3}s` }} />)}
                </div>
                <div className="space-y-2">
                  {[["P0", "#FF4757", "cat.fire"], ["P1", "#FF8A3D", "cat.medical"], ["P2", "#4389FF", "cat.flood"]].map(([p, c, k]) => (
                    <div key={p} data-preview-item className="flex items-center justify-between rounded-lg border border-line bg-bg2 px-3 py-2.5"><span className="text-sm">{t(k as Key)}</span><span className="rounded border px-1.5 font-mono text-[11px]" style={{ color: c, borderColor: `${c}55`, background: `${c}18` }}>{p}</span></div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-fg/10 bg-gradient-to-br from-brand/12 via-card to-[#ff9a62]/18 p-8 text-center sm:p-14">
            <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
            <div className="relative">
              <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">{t("cta.title")}</h2>
              <p className="mx-auto mt-4 max-w-xl text-muted">{t("cta.body")}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/login" className="group inline-flex h-12 items-center gap-2 rounded-lg bg-brand px-7 font-medium text-white shadow-[0_10px_30px_-8px_rgba(67,137,255,.7)] transition hover:-translate-y-0.5 active:scale-[.96]">{t("hero.command")}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></Link>
                <Link href="/report" className="inline-flex h-12 items-center gap-2 rounded-lg border border-fg/15 px-7 font-medium transition hover:-translate-y-0.5 hover:bg-fg/5 active:scale-[.96]"><Siren className="h-5 w-5" />{t("hero.report")}</Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted sm:flex-row">
          <p>{t("foot")}</p>
          <div className="flex items-center gap-2"><Link href="/volunteer/register" className="mr-2 transition hover:text-fg">{t("nav.volunteer")}</Link><LanguageSwitcher /><ThemeToggle /></div>
        </div>
      </footer>
    </main>
  );
}
