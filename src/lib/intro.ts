import { useSyncExternalStore } from "react";

const KEY = "sd-intro-seen";

// Decided once per page load: play the intro only on "/", once per tab session,
// and never with reduced motion.
function decide(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.pathname !== "/") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    return window.sessionStorage.getItem(KEY) !== "1";
  } catch {
    /* storage blocked: just play it */
    return true;
  }
}

const willPlay = decide();
let ready = !willPlay;
let fresh = willPlay;
const listeners = new Set<() => void>();

export const introWillPlay = () => willPlay;

/** True only until the intro has finished once. Read it at mount to pick animation timing. */
export const introFresh = () => fresh;

export function markIntroSeen() {
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    /* storage blocked: nothing to do */
  }
}

export function markIntroReady() {
  if (ready) return;
  ready = true;
  fresh = false;
  listeners.forEach((l) => l());
}

/** False while the intro is on screen, true once the page may start animating. */
export function useIntroReady(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => ready,
    () => true,
  );
}