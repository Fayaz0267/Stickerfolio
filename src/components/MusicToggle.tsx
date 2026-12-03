import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

/*
  Background music + hover sound
  - Browsers block sound until the visitor interacts with the page, so the music starts on the
    first tap, click or key press anywhere. The button shows "sound on" from the start.
  - The button mutes and unmutes EVERYTHING (music and hover sound). Muting is remembered for the
    next visit.
  - It pauses when the tab is hidden and resumes when the visitor comes back.
  - Hover sound: whenever a mouse moves onto a link or button, HOVER_SRC plays a short blip. It only
    works after the visitor has clicked or pressed a key once (browser rule), and not on touch
    screens, because touch has no hover.
  - Both files go in /public. Change SRC / HOVER_SRC if yours have different names.
*/

const SRC = "/music.m4a";
const VOLUME = 0.3;
const HOVER_SRC = "/click.mp3";
const HOVER_VOLUME = 0.35;
const HOVER_GAP_MS = 50; // never play two hover sounds closer together than this
const HOVER_TARGETS = 'a[href], button, [role="button"], [data-hover-sound]';
const KEY = "music-muted";

function savedMuted() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function saveMuted(muted: boolean) {
  try {
    if (muted) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: the choice just isn't remembered */
  }
}

export default function MusicToggle() {
  const [on, setOn] = useState(() => !savedMuted());
  const wanted = useRef(on); // does the visitor want sound right now?
  const audio = useRef<HTMLAudioElement | null>(null);

  const play = useCallback(async () => {
    if (!audio.current) {
      const a = new Audio(SRC);
      a.loop = true;
      a.volume = VOLUME;
      audio.current = a;
    }
    try {
      await audio.current.play();
    } catch {
      /* blocked until the visitor interacts; the first-tap listener or the button retries */
    }
  }, []);

  // Start on the first tap, click or key press anywhere on the page (but not on the button itself,
  // which handles its own tap).
  useEffect(() => {
    if (!wanted.current) return;
    const events = ["pointerdown", "keydown", "touchend"] as const;

    function start(e: Event) {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.("[data-music-toggle]")) return;
      if (wanted.current) void play();
      stop();
    }
    function stop() {
      events.forEach((name) => window.removeEventListener(name, start));
    }

    events.forEach((name) => window.addEventListener(name, start, { passive: true }));
    return stop;
  }, [play]);

  // Pause when the tab is hidden, resume when it is back.
  useEffect(() => {
    const onVisibility = () => {
      const a = audio.current;
      if (!a) return;
      if (document.hidden) a.pause();
      else if (wanted.current) void play();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [play]);

  // Hover sound: a blip whenever the mouse moves onto a link or button.
  useEffect(() => {
    // A few copies so quick hovers can overlap instead of cutting each other off.
    const pool = Array.from({ length: 4 }, () => {
      const a = new Audio(HOVER_SRC);
      a.preload = "auto";
      a.volume = HOVER_VOLUME;
      return a;
    });
    let next = 0;
    let lastTime = 0;
    let lastEl: Element | null = null;

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !wanted.current || document.hidden) return;
      const el = (e.target as Element | null)?.closest?.(HOVER_TARGETS) ?? null;
      // Moving between children of the same button must not retrigger the sound.
      if (!el) {
        lastEl = null;
        return;
      }
      if (el === lastEl || el.hasAttribute("disabled") || el.closest("[data-no-hover-sound]")) return;
      lastEl = el;

      const now = performance.now();
      if (now - lastTime < HOVER_GAP_MS) return;
      lastTime = now;

      const a = pool[next++ % pool.length];
      a.currentTime = 0;
      // Blocked until the visitor has interacted once: ignore the error, it just stays silent.
      a.play().catch(() => {});
    };

    document.addEventListener("pointerover", onOver, { passive: true });
    return () => document.removeEventListener("pointerover", onOver);
  }, []);

  const toggle = () => {
    const a = audio.current;
    const playing = !!a && !a.paused;

    if (wanted.current && playing) {
      // Playing: mute it.
      wanted.current = false;
      a?.pause();
      setOn(false);
      saveMuted(true);
    } else if (wanted.current) {
      // Sound is "on" but nothing has started yet (the first tap landed on the button): start it.
      void play();
    } else {
      // Muted: turn it back on.
      wanted.current = true;
      setOn(true);
      saveMuted(false);
      void play();
    }
  };

  return (
    <button
      type="button"
      data-music-toggle
      onClick={toggle}
      aria-label={on ? "Mute background music" : "Play background music"}
      aria-pressed={on}
      className="fixed bottom-4 left-4 z-50 grid h-11 w-11 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-[3px_3px_0_0_var(--color-ink)] transition-transform active:scale-90"
    >
      {on ? <Volume2 className="h-5 w-5" aria-hidden="true" /> : <VolumeX className="h-5 w-5" aria-hidden="true" />}
    </button>
  );
}