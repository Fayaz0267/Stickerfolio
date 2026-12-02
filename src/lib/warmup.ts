import { CASE_STUDIES, LIGHT_PROJECTS } from "../content/site";
import { coverSrc, screenSrc } from "./assets";

/*
  Warm-up: do the one-time loading work while the intro is playing.

  What it does (once per page load, in this order, one small step at a time so the intro animation
  stays smooth):
    1. waits for the fonts
    2. downloads the code for the case study page, the carousel, and Lightfall (wide screens only)
    3. downloads and decodes the images: your photo, every cover, then every screenshot

  What it does not do: it cannot make per-frame work cheaper. If something is heavy to draw every
  frame, it needs lighter settings, not preloading.

  Phones on a data saver, or on a very slow connection, only get the covers.
*/

let started = false;

type Net = { saveData?: boolean; effectiveType?: string };
const lowData = () => {
  const c = (navigator as Navigator & { connection?: Net }).connection;
  return Boolean(c?.saveData) || c?.effectiveType === "2g" || c?.effectiveType === "slow-2g";
};

/** Waits for a quiet moment on the main thread, so loading never fights an animation. */
const breathe = () =>
  new Promise<void>((resolve) => {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(() => resolve(), { timeout: 400 });
    } else {
      globalThis.setTimeout(resolve, 60);
    }
  });

/** Downloads and decodes an image. Never rejects, and gives up after 8 seconds. */
function loadImage(src: string) {
  return new Promise<void>((resolve) => {
    if (!src) return resolve();
    const img = new Image();
    // Same mode as the carousel uses, so the browser reuses the download.
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.src = src;
    const done = () => resolve();
    const timer = window.setTimeout(done, 8000);
    img
      .decode()
      .catch(() => undefined)
      .finally(() => {
        window.clearTimeout(timer);
        done();
      });
  });
}

async function run() {
  // 1. Fonts (no wait needed beyond what the browser already does).
  void document.fonts?.ready;

  // 2. Code for the places you are likely to go next.
  const wide = window.matchMedia("(min-width: 768px)").matches;
  const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  await breathe();
  void import("../pages/Work");
  await breathe();
  void import("../components/FlexCarousel");
  if (wide && motionOk) {
    await breathe();
    void import("../components/Lightfall");
  }

  // 3. Images, one at a time.
  const covers = [...LIGHT_PROJECTS.map((p) => coverSrc(p)), ...CASE_STUDIES.map((s) => coverSrc(s))];
  const screens = CASE_STUDIES.flatMap((s) => s.screens.map((sc, i) => screenSrc(s.id, sc, i)));
  const queue = ["/me.webp", ...covers, ...(lowData() ? [] : screens)];
  const seen = new Set<string>();
  for (const src of queue) {
    if (seen.has(src)) continue;
    seen.add(src);
    await breathe();
    await loadImage(src);
  }
}

/**
 * Starts the warm-up. Safe to call more than once; it only runs once.
 * "now" is for when the intro is playing. "idle" waits a couple of seconds, for visits with no intro.
 */
export function warmUp(mode: "now" | "idle" = "now") {
  if (started || typeof window === "undefined") return;
  started = true;
  const go = () => void run().catch(() => undefined);
  if (mode === "now") go();
  else window.setTimeout(go, 2000);
}