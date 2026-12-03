// src/SoundProvider.jsx
import { createContext, useContext, useEffect, useRef, useState } from "react";

const SoundContext = createContext({
  muted: false,
  toggleMute: () => {},
  playSound: () => {},
});
export const useSound = () => useContext(SoundContext);

const SOUND_FILES = {
  click: ["/audio/click.mp3", 0.5],
  hover: ["/audio/hover.mp3", 0.15],
  toggle: ["/audio/toggle.mp3", 0.4],
  success: ["/audio/success.mp3", 0.5],
  error: ["/audio/error.mp3", 0.4],
  whoosh: ["/audio/whoosh.mp3", 0.3],
};

const SELECTOR = "button, a, [data-sound]";

export function SoundProvider({ children }) {
  const bg = useRef(null);
  const sounds = useRef({});
  const started = useRef(false);
  const mutedRef = useRef(false);

  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem("muted") === "1"; } catch { return false; }
  });

  // sync mute state
  useEffect(() => {
    mutedRef.current = muted;
    if (bg.current) bg.current.muted = muted;
    try { localStorage.setItem("muted", muted ? "1" : "0"); } catch {}
  }, [muted]);

  const playSound = (name) => {
    const a = sounds.current[name];
    if (!a || mutedRef.current) return;
    a.currentTime = 0;
    a.play().catch(() => {});
  };

  useEffect(() => {
    // background music (not fetched until first interaction)
    bg.current = new Audio();
    bg.current.loop = true;
    bg.current.volume = 0.2;
    bg.current.preload = "none";
    bg.current.muted = mutedRef.current;

    // effects
    Object.entries(SOUND_FILES).forEach(([name, [src, vol]]) => {
      const a = new Audio(src);
      a.volume = vol;
      a.preload = "auto";
      sounds.current[name] = a;
    });

    // start music on first user interaction
    const start = () => {
      if (started.current) return;
      started.current = true;
      bg.current.src = "/audio/bg.mp3";
      bg.current.play().catch(() => { started.current = false; });
    };
    const startEvents = ["pointerdown", "keydown", "touchstart"];
    startEvents.forEach((e) => window.addEventListener(e, start));

    // click sound on every button/link (skip with data-no-click-sound)
    const onClick = (e) => {
      const el = e.target.closest(SELECTOR);
      if (el && !el.hasAttribute("data-no-click-sound")) playSound("click");
    };

    // hover sound, desktop only
    const canHover = window.matchMedia("(hover: hover)").matches;
    const onOver = (e) => {
      const el = e.target.closest(SELECTOR);
      if (el && !el.contains(e.relatedTarget)) playSound("hover");
    };

    // pause music when tab is hidden
    const onVis = () => {
      if (!started.current) return;
      if (document.hidden) bg.current.pause();
      else bg.current.play().catch(() => {});
    };

    document.addEventListener("click", onClick);
    if (canHover) document.addEventListener("mouseover", onOver);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      startEvents.forEach((e) => window.removeEventListener(e, start));
      document.removeEventListener("click", onClick);
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("visibilitychange", onVis);
      bg.current.pause();
    };
  }, []);

  return (
    <SoundContext.Provider
      value={{ muted, toggleMute: () => setMuted((m) => !m), playSound }}
    >
      {children}
    </SoundContext.Provider>
  );
}