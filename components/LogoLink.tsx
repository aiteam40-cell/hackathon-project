"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";

/** Logo link: goes home; when already there it scrolls to the top, or (if already at the top) gives a visible pulse. */
export function LogoLink({ href, className, children, onNavigate }: { href: string; className?: string; children: React.ReactNode; onNavigate?: () => void }) {
  const path = usePathname();
  const el = useRef<HTMLAnchorElement>(null);
  return (
    <Link ref={el} href={href} aria-label="Sentinel home" className={`${className ?? ""} transition active:scale-[.96]`}
      onClick={(e) => {
        onNavigate?.();
        if (path !== href) return;
        e.preventDefault();
        if (window.scrollY > 4) window.scrollTo({ top: 0, behavior: "smooth" });
        else { const n = el.current; if (n) { n.classList.remove("anim-badge"); void n.offsetWidth; n.classList.add("anim-badge"); } }
      }}>
      {children}
    </Link>
  );
}
