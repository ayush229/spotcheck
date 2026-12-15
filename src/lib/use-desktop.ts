"use client";
import { useSyncExternalStore } from "react";

const DESKTOP = "(min-width: 1024px)";

export const useDesktop = () =>
  useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(DESKTOP);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
