import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import {
  isSoundPlaying,
  pauseSound,
  playChime,
  playClick,
  playHover,
  resumeSound,
  setSoundEnabled,
  unlockSound,
} from "../lib/sound";

/*
  Sound for the whole site, with no audio files
  - The music and every sound effect are synthesised in the browser (see src/lib/sound.ts).
  - Browsers block sound until the visitor interacts, so everything starts on the first tap, click
    or key press anywhere. The button shows "sound on" from the start.
  - The button mutes and unmutes EVERYTHING (music, hover blips, click pops). The choice is
    remembered for the next visit.
  - It pauses when the tab is hidden and carries on when the visitor comes back.
  - Hover blip: whenever a mouse moves onto a link or button. Not on touch screens, which have no hover.
  - Click pop: whenever a link or button is pressed, with a mouse or a finger.
  - To silence a particular element, add data-no-sound to it (or to anything that contains it).
    data-no-hover-sound still works too.
*/

const KEY = "site-sound"; // saved as "on" or "off"
const DEFAULT_ON = true; // what a first-time visitor gets. Set to false to start muted.
const HOVER_GAP_MS = 60; // never play two hover blips closer together than this
const TARGETS = 'a[href], button, [role="button"], [data-hover-sound]';
const SILENT = "[data-no-sound], [data-no-hover-sound], [data-music-toggle]";

function readOn() {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? DEFAULT_ON : v === "on";
  } catch {
    return DEFAULT_ON;
  }
}

function writeOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* storage unavailable: the choice just isn't remembered */
  }
}

function targetOf(node: EventTarget | null): Element | null {
  const el = (node as Element | null)?.closest?.(TARGETS) ?? null;
  if (!el || el.hasAttribute("disabled") || el.closest(SILENT)) return null;
  return el;
}

export default function MusicToggle() {
  const [on, setOn] = useState(readOn);

  // Keep the sound engine in step with the button.
  useEffect(() => {
    setSoundEnabled(on);
  }, [on]);

  // Start on the first tap, click or key press anywhere (but not on the button itself, which
  // handles its own tap).
  useEffect(() => {
    if (!on) return;
    const events = ["pointerdown", "keydown", "touchend", "click"] as const;
    let done = false;

    function stop() {
      events.forEach((name) => window.removeEventListener(name, start));
    }
    function start(e: Event) {
      if (done) return;
      if ((e.target as HTMLElement | null)?.closest?.("[data-music-toggle]")) return;
      // Some events (like pointerdown on iPhones) don't count as a "real" tap for audio, so keep
      // listening until one of them works.
      void unlockSound().then((ok) => {
        if (ok) {
          done = true;
          stop();
        }
      });
    }

    events.forEach((name) => window.addEventListener(name, start, { passive: true }));
    return stop;
  }, [on]);

  // Pause when the tab is hidden, resume when it is back.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) pauseSound();
      else resumeSound();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Hover blips and click pops.
  useEffect(() => {
    let lastEl: Element | null = null;
    let lastTime = 0;

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = targetOf(e.target);
      if (!el) {
        lastEl = null;
        return;
      }
      // Moving between children of the same button must not retrigger the sound.
      if (el === lastEl) return;
      lastEl = el;

      const now = performance.now();
      if (now - lastTime < HOVER_GAP_MS) return;
      lastTime = now;
      playHover();
    };

    const onDown = (e: PointerEvent) => {
      if (targetOf(e.target)) playClick();
    };

    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", onDown);
    };
  }, []);

  const toggle = () => {
    // Sound is "on" but nothing has started yet (the very first tap landed on this button): start it.
    if (on && !isSoundPlaying()) {
      void unlockSound().then((ok) => {
        if (ok) playChime();
      });
      return;
    }

    const next = !on;
    setOn(next);
    writeOn(next);
    setSoundEnabled(next);
    if (next) {
      // This click is a real tap, so it is allowed to start the sound.
      void unlockSound().then((ok) => {
        if (ok) playChime();
      });
    }
  };

  return (
    <button
      type="button"
      data-music-toggle
      onClick={toggle}
      aria-label={on ? "Mute sound" : "Turn sound on"}
      aria-pressed={on}
      className="fixed bottom-4 left-4 z-50 grid h-11 w-11 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-[3px_3px_0_0_var(--color-ink)] transition-transform active:scale-90"
    >
      {on ? (
        <Volume2 className="h-5 w-5" aria-hidden="true" />
      ) : (
        <VolumeX className="h-5 w-5" aria-hidden="true" />
      )}
    </button>
  );
}