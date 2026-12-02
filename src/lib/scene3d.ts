import { useSyncExternalStore } from "react";

const KEY = "sd-3d-v2";
export type Tier = "full" | "lite" | "off";

const read = () => {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};

let enabled = typeof window === "undefined" ? true : read();
const listeners = new Set<() => void>();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

export const use3dEnabled = () =>
  useSyncExternalStore(
    subscribe,
    () => enabled,
    () => true,
  );

/** Flips the setting, remembers it, and returns the new value. */
export function toggle3d(): boolean {
  enabled = !enabled;
  try {
    window.localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    /* storage blocked: the choice just isn't remembered */
  }
  listeners.forEach((l) => l());
  return enabled;
}

export function detectTier(): Tier {
  if (typeof window === "undefined") return "off";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "off";

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return "off";

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return coarse || weak ? "lite" : "full";
}