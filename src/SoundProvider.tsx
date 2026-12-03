import {
  createContext, useContext, useEffect, useRef, useState, type ReactNode,
} from "react";

type SoundName = "click" | "hover" | "toggle" | "success" | "error" | "whoosh";

interface SoundCtx {
  muted: boolean;
  toggleMute: () => void;
  playSound: (name: SoundName) => void;
}

const SoundContext = createContext<SoundCtx>({
  muted: false,
  toggleMute: () => {},
  playSound: () => {},
});
export const useSound = () => useContext(SoundContext);

const SOUND_FILES: Record<SoundName, [string, number]> = {
  click: ["/audio/click.mp3", 0.5],
  hover: ["/audio/hover.mp3", 0.15],
  toggle: ["/audio/toggle.mp3", 0.4],
  success: ["/audio/success.mp3", 0.5],
  error: ["/audio/error.mp3", 0.4],
  whoosh: ["/audio/whoosh.mp3", 0.3],
};

const SELECTOR = "button, a, [data-sound]";

export function SoundProvider({ children }: { children: ReactNode }) {
  const bg = useRef<HTMLAudioElement | null>(null);
  const sounds = useRef<Partial<Record<SoundName, HTMLAudioElement>>>({});
  const started = useRef(false);
  const mutedRef = useRef(false);

  const [muted, setMuted] = useState<boolean>(() => {
    try { return localStorage.getItem("muted") === "1"; } catch { return false; }
  });

  useEffect(() => {
    mutedRef.current = muted;
    if (bg.current) bg.current.muted = muted;
    try { localStorage.setItem("muted", muted ? "1" : "0"); } catch {}
  }, [muted]);

  const playSound = (name: SoundName) => {
    const a = sounds.current[name];
    if (!a || mutedRef.current) return;
    a.currentTime = 0;
    a.play().catch(() => {});
  };

  useEffect(() => {
    const music = new Audio();
    music.loop = true;
    music.volume = 0.2;
    music.preload = "none";
    music.muted = mutedRef.current;
    bg.current = music;

    (Object.keys(SOUND_FILES) as SoundName[]).forEach((name) => {
      const [src, vol] = SOUND_FILES[name];
      const a = new Audio(src);
      a.volume = vol;
      a.preload = "auto";
      sounds.current[name] = a;
    });

    const start = () => {
      if (started.current) return;
      started.current = true;
      music.src = "/audio/bg.mp3";
      music.play().catch(() => { started.current = false; });
    };
    const startEvents = ["pointerdown", "keydown", "touchstart"];
    startEvents.forEach((e) => window.addEventListener(e, start));

    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest(SELECTOR);
      if (el && !el.hasAttribute("data-no-click-sound")) playSound("click");
    };

    const canHover = window.matchMedia("(hover: hover)").matches;
    const onOver = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest(SELECTOR);
      if (el && !el.contains(e.relatedTarget as Node | null)) playSound("hover");
    };

    const onVis = () => {
      if (!started.current) return;
      if (document.hidden) music.pause();
      else music.play().catch(() => {});
    };

    document.addEventListener("click", onClick);
    if (canHover) document.addEventListener("mouseover", onOver);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      startEvents.forEach((e) => window.removeEventListener(e, start));
      document.removeEventListener("click", onClick);
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("visibilitychange", onVis);
      music.pause();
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