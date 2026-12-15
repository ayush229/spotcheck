"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export interface Line {
  text: string;
  claimId?: string;
}

const never = () => () => {};

/** Reads lines aloud one at a time, reporting which claim is being read. */
export function useSpeech(onClaim: (id: string) => void) {
  const supported = useSyncExternalStore(never, () => "speechSynthesis" in window, () => false);
  const [speaking, setSpeaking] = useState(false);
  const run = useRef(0);
  const report = useRef(onClaim);
  useEffect(() => {
    report.current = onClaim;
  });

  const stop = useCallback(() => {
    run.current++;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  useEffect(() => () => {
    run.current++;
    window.speechSynthesis?.cancel();
  }, []);

  const speak = useCallback((lines: Line[]) => {
    const synth = window.speechSynthesis;
    const current = ++run.current;
    synth.cancel();
    setSpeaking(true);
    const language = navigator.language || "en-US";
    const voices = synth.getVoices().filter((v) => v.lang.slice(0, 2) === language.slice(0, 2));
    const voice = voices.find((v) => /natural|neural|premium|enhanced/i.test(v.name)) ?? voices.find((v) => v.default);
    const next = (i: number) => {
      if (run.current !== current) return;
      const line = lines[i];
      if (!line) {
        setSpeaking(false);
        return;
      }
      if (line.claimId) report.current(line.claimId);
      const utterance = new SpeechSynthesisUtterance(line.text);
      utterance.lang = language;
      if (voice) utterance.voice = voice;
      utterance.onend = () => next(i + 1);
      utterance.onerror = () => run.current === current && setSpeaking(false);
      synth.speak(utterance);
    };
    next(0);
  }, []);

  return { supported, speaking, speak, stop };
}
