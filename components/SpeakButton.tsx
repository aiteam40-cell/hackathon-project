"use client";
import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { SPEECH_LANG } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

/** Reads text aloud with the device's own voice (no network). Hidden where speech synthesis isn't available. */
export function SpeakButton({ text, className }: { text: string; className?: string }) {
  const { t, lang } = useT();
  const [ok, setOk] = useState(false); const [speaking, setSpeaking] = useState(false);
  useEffect(() => { setOk("speechSynthesis" in window); return () => { if ("speechSynthesis" in window) speechSynthesis.cancel(); }; }, []);
  if (!ok) return null;
  const toggle = () => {
    if (speaking) { speechSynthesis.cancel(); setSpeaking(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = SPEECH_LANG[lang]; u.rate = 0.95;
    const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(SPEECH_LANG[lang].slice(0, 2)));
    if (v) u.voice = v;
    u.onend = u.onerror = () => setSpeaking(false);
    speechSynthesis.cancel(); speechSynthesis.speak(u); setSpeaking(true);
  };
  return <Button type="button" variant="secondary" size="sm" onClick={toggle} aria-pressed={speaking} className={className}>{speaking ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-4 w-4" />}{speaking ? t("a11y.stop") : t("a11y.listen")}</Button>;
}
