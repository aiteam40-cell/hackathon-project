import { useId } from "react";

/**
 * Sentinel mark: a watchtower shield with a vigilant eye and a radar arc — "always watching over you".
 * `tint` uses the current role accent (--c-brand) instead of the brand gradient.
 */
export function LogoMark({ size = 36, tint = false, className }: { size?: number; tint?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden>
      <defs>
        <linearGradient id={`sg${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tint ? "var(--c-brand)" : "#ff8a1f"} />
          <stop offset="1" stopColor={tint ? "var(--c-brand)" : "#e11d74"} />
        </linearGradient>
      </defs>
      <path d="M24 2.5 42 9v13.5c0 11.2-7.6 20.6-18 23.9C13.6 43.1 6 33.7 6 22.5V9z" fill={`url(#sg${id})`} />
      <path d="M24 2.5 42 9v13.5c0 11.2-7.6 20.6-18 23.9C13.6 43.1 6 33.7 6 22.5V9z" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1" />
      <path d="M14.5 14.5a13.5 13.5 0 0 1 19 0" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".7" />
      <path d="M11.5 25c3.2-5 7.4-7.5 12.5-7.5S33.3 20 36.5 25c-3.2 5-7.4 7.5-12.5 7.5S14.7 30 11.5 25z" fill="#fff" />
      <circle cx="24" cy="25" r="4.6" fill={tint ? "var(--c-brand)" : "#1a1614"} />
      <circle cx="25.6" cy="23.4" r="1.4" fill="#fff" />
    </svg>
  );
}

export function Wordmark({ sub }: { sub?: React.ReactNode }) {
  return (
    <span className="leading-tight">
      <span className="block text-[15px] font-extrabold uppercase tracking-[.18em]">Sentinel</span>
      {sub && <span className="block text-[10px] font-semibold uppercase tracking-[.14em] text-brand">{sub}</span>}
    </span>
  );
}
