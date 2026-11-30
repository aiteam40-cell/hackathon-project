"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/* Minimal typings for the Web Speech API (not in TypeScript's DOM lib). */
interface SpeechResult { isFinal: boolean; 0: { transcript: string } }
interface SpeechEvent { resultIndex: number; results: ArrayLike<SpeechResult> }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: SpeechEvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type RecognitionCtor = new () => Recognition;
const getRecognition = (): RecognitionCtor | undefined =>
  typeof window === "undefined" ? undefined : ((window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition);

export type VoiceState = "idle" | "listening" | "done" | "denied" | "unsupported";
const MAX_MS = 90_000;

/**
 * Voice-first reporting (PRD §6.1): records the original audio with MediaRecorder and, where the browser supports it,
 * transcribes live with the Web Speech API in the chosen language. Either part can fail without blocking the report.
 */
export function useVoice(lang: string, onText: (text: string) => void) {
  const [state, setState] = useState<VoiceState>("idle");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [canTranscribe, setCanTranscribe] = useState(true);
  const rec = useRef<Recognition | null>(null);
  const media = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const finalText = useRef("");
  const timers = useRef<{ stop?: ReturnType<typeof setTimeout>; tick?: ReturnType<typeof setInterval>; raf?: number }>({});
  const textCb = useRef(onText);
  useEffect(() => { textCb.current = onText; }, [onText]);

  useEffect(() => { setCanTranscribe(Boolean(getRecognition())); }, []);

  const cleanup = useCallback(() => {
    clearTimeout(timers.current.stop); clearInterval(timers.current.tick); if (timers.current.raf) cancelAnimationFrame(timers.current.raf);
    stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setLevel(0);
  }, []);

  const stop = useCallback(() => {
    try { rec.current?.stop(); } catch { /* already stopped */ }
    if (media.current?.state === "recording") media.current.stop();
    cleanup();
  }, [cleanup]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia && !getRecognition()) { setState("unsupported"); return; }
    finalText.current = ""; setAudio(null); setSeconds(0);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch { setState("denied"); return; }

    // 1. Keep the original audio for coordinators.
    if (typeof MediaRecorder !== "undefined") {
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
      const mr = new MediaRecorder(stream.current, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
      const chunks: BlobPart[] = [];
      mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      mr.onstop = () => { const b = new Blob(chunks, { type: mr.mimeType || "audio/webm" }); if (b.size > 1000) setAudio(b); setState("done"); };
      mr.start(1000); media.current = mr;
    }

    // 2. Live transcription where available.
    const R = getRecognition();
    if (R) {
      const r = new R(); r.lang = lang; r.continuous = true; r.interimResults = true;
      r.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText.current += res[0].transcript.trim() + " "; else interim += res[0].transcript;
        }
        textCb.current((finalText.current + interim).trim());
      };
      r.onerror = (e) => { if (e.error === "not-allowed") setState("denied"); if (e.error === "language-not-supported" || e.error === "service-not-allowed") setCanTranscribe(false); };
      r.onend = () => { if (media.current?.state === "recording") { try { r.start(); } catch { /* ended */ } } }; // Chrome stops after silences
      try { r.start(); rec.current = r; } catch { setCanTranscribe(false); }
    }

    // 3. Visual level meter + time limit.
    try {
      const ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(stream.current).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const loop = () => { an.getByteFrequencyData(buf); setLevel(buf.reduce((a, b) => a + b, 0) / buf.length / 128); timers.current.raf = requestAnimationFrame(loop); };
      loop();
    } catch { /* meter is decorative */ }
    const t0 = Date.now();
    timers.current.tick = setInterval(() => setSeconds(Math.round((Date.now() - t0) / 1000)), 500);
    timers.current.stop = setTimeout(stop, MAX_MS);
    setState("listening");
  }, [lang, stop]);

  const reset = useCallback(() => { stop(); setAudio(null); setState("idle"); setSeconds(0); }, [stop]);
  useEffect(() => () => { try { rec.current?.abort(); } catch { /* noop */ } if (media.current?.state === "recording") media.current.stop(); cleanup(); }, [cleanup]);

  return { state, audio, level, seconds, canTranscribe, start, stop, reset };
}
