import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

/*
  Background music
  - Browsers block sound until the visitor interacts with the page, so the music starts on the
    first tap, click or key press anywhere. The button shows "sound on" from the start.
  - The button mutes and unmutes. Muting is remembered for the next visit.
  - It pauses when the tab is hidden and resumes when the visitor comes back.
  - The file is put in /public. Change SRC if yours has a different name.
*/

const SRC = "/music.m4a";
const VOLUME = 0.3;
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
  const wanted = useRef(on); // does the visitor want music right now?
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