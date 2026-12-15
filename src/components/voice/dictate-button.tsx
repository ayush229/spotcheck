"use client";
import { Mic } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";

interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

const ctor = (): RecognitionCtor | undefined => {
  const w = window as unknown as Record<string, RecognitionCtor | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const never = () => () => {};

/** Speech to text with the browser’s own recogniser. Hidden where there isn’t one. */
export function DictateButton({
  onText, label, className,
}: {
  onText: (text: string) => void;
  label: string;
  className?: string;
}) {
  const supported = useSyncExternalStore(never, () => Boolean(ctor()), () => false);
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const latest = useRef(onText);
  useEffect(() => {
    latest.current = onText;
  });
  useEffect(() => () => recognition.current?.abort(), []);

  if (!supported) return null;

  const toggle = () => {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Ctor = ctor()!;
    const r = new Ctor();
    r.lang = navigator.language || "en-US";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) latest.current(e.results[i][0].transcript.trim());
      }
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        toast.error("Allow the microphone in your browser to dictate.");
      } else if (e.error !== "aborted" && e.error !== "no-speech") {
        toast.error("Dictation stopped. Try again.");
      }
    };
    r.onend = () => setListening(false);
    recognition.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={listening}
      aria-label={listening ? "Stop dictating" : label}
      title={listening ? "Stop dictating" : label}
      className={cn(
        "relative grid size-11 place-items-center rounded-xl transition-colors",
        listening ? "bg-button text-on-button" : "text-ink-2 hover:bg-fill hover:text-ink",
        className,
      )}
    >
      {listening && <span className="absolute inset-0 animate-ping rounded-xl bg-clay/40" aria-hidden />}
      <Mic className="relative size-5" aria-hidden />
    </button>
  );
}
