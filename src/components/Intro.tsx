import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import { ArrowRight } from "lucide-react";
import { SITE } from "../content/site";
import { getLenis } from "../lib/lenis";
import { introWillPlay, markIntroReady, markIntroSeen } from "../lib/intro";
import { warmUp } from "../lib/warmup";
import SpinBadge from "./SpinBadge";
import { FaceSticker, SparkSticker, StarSticker } from "./stickers/shapes";

/*
  The sequence
  ------------
  Stickers slap on and then float, lean toward your cursor and spin when clicked. Two tapes of
  text slide in and keep scrolling. A greeting cycles through languages (each one named underneath)
  and lands on "I'm", the name drops in letter by letter, the full stop is stamped on with a burst of
  confetti, and a hand-drawn underline scribbles itself beneath it.

  The Enter button
  - The intro no longer closes by itself. It waits until the page has really loaded (the animation
    has played, the window "load" event has fired, the fonts are ready and warmUp has finished),
    then an ENTER button pops in. Clicking it (or pressing Enter, Space or Esc) opens the site.
  - If something is slow, the button still appears after LOAD_CAP_MS, so nobody is stuck here.
  - The loading counter in the corner climbs towards 92%, then fills to 100% when loading is done.
  - Clicking Enter is a tap, so the background music (MusicToggle) starts at the same moment.
  - The curtain leaves in three layers: paper, then orange, then ink.
*/

/* ---------- Content you can edit ---------- */

// Placeholders: swap in whichever greetings you like. Keep "I'm" last so it reads "I'm <name>."
const GREETINGS: { t: string; lang: string }[] = [
  { t: "Hello", lang: "English" },
  { t: "నమస్కారం", lang: "Telugu" },
  { t: "नमस्ते", lang: "Hindi" },
  // { t: "வணக்கம்", lang: "Tamil" },
  // { t: "Hola", lang: "Spanish" },
  { t: "こんにちは", lang: "Japanese" },
  { t: "Bonjour", lang: "French" },
  { t: "مرحبا", lang: "Arabic" },
  { t: "ನಮಸ್ಕಾರ", lang: "Kannada" },
  { t: "I’m", lang: "" },
];
const TAPE_EXTRA = ["Hyderabad, India", "Open to internships and freelance", "Say hello"];

/* ---------- Timing ---------- */

const ease: [number, number, number, number] = [0.76, 0, 0.24, 1];
const LOAD_CAP_MS = 10000; // the Enter button appears after this long even if loading is not finished
const GREET_START = 250; // ms before the first greeting
const GREET_STEP = 350; // ms per greeting
const NAME_AT = (GREET_START + (GREETINGS.length - 1) * GREET_STEP) / 1000 + 0.03; // seconds
const LETTER_STEP = 0.06;

const PARTICLE_COLORS = [
  "var(--color-signal)",
  "var(--color-ink)",
  "var(--color-paper)",
  "color-mix(in srgb, var(--color-signal) 45%, var(--color-paper))",
];

// Random values are made outside the component so rendering stays pure.
// It is passed to useState below, so it runs once, when the intro first mounts.
function makeParticles() {
  return Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const d = 90 + Math.random() * 150;
    return {
      dx: Math.cos(a) * d,
      dy: Math.sin(a) * d + 40, // a little gravity
      size: 8 + Math.random() * 10,
      kind: i % 4 === 3 ? "star" : Math.random() > 0.4 ? "round" : "square",
      color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
      spin: (Math.random() - 0.5) * 360,
    };
  });
}

/* ---------- Pieces ---------- */

// A sticker: slaps on, floats, leans toward the cursor, spins when clicked.
function Sticker({
  children,
  delay,
  rotate,
  depth,
  sx,
  sy,
  float = 3.2,
  reduce,
}: {
  children: ReactNode;
  delay: number;
  rotate: number;
  depth: number;
  sx: MotionValue<number>;
  sy: MotionValue<number>;
  float?: number;
  reduce: boolean;
}) {
  const x = useTransform(sx, (v) => v * depth);
  const y = useTransform(sy, (v) => v * depth);
  const [spins, setSpins] = useState(0);

  return (
    <motion.div style={{ x, y }}>
      <motion.div
        initial={reduce ? { opacity: 0, rotate } : { scale: 2.4, opacity: 0, rotate: rotate - 25 }}
        animate={{ scale: 1, opacity: 1, rotate }}
        transition={{ type: "spring", stiffness: 420, damping: 18, delay }}
      >
        <motion.div
          animate={reduce ? undefined : { y: [0, -8, 0] }}
          transition={{ duration: float, repeat: Infinity, ease: "easeInOut", delay: delay + 0.9 }}
        >
          <motion.div
            className="cursor-pointer"
            animate={{ rotate: spins * 360 }}
            transition={{ type: "spring", stiffness: 140, damping: 14 }}
            whileHover={reduce ? undefined : { scale: 1.12 }}
            whileTap={reduce ? undefined : { scale: 0.88 }}
            onClick={() => setSpins((n) => n + 1)}
          >
            {children}
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

// A band of text that slides in and keeps scrolling.
function Tape({
  items,
  className,
  style,
  from,
  reverse,
  delay,
  reduce,
}: {
  items: string[];
  className: string;
  style: { rotate: number };
  from: "left" | "right";
  reverse?: boolean;
  delay: number;
  reduce: boolean;
}) {
  const group = (
    <div className="flex shrink-0 items-center" aria-hidden="true">
      {Array.from({ length: 4 }).flatMap((_, r) =>
        items.map((t, i) => (
          <span key={`${r}-${i}`} className="flex items-center whitespace-nowrap">
            <span className="px-5">{t}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
          </span>
        )),
      )}
    </div>
  );

  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none absolute -left-[10%] w-[120%] overflow-hidden border-y-2 border-ink py-2 font-mono text-xs uppercase tracking-widest ${className}`}
      style={style}
      initial={{ x: reduce ? 0 : from === "left" ? "-110%" : "110%" }}
      animate={{ x: 0 }}
      transition={{ type: "spring", stiffness: 70, damping: 16, delay }}
    >
      <motion.div
        className="flex w-max"
        animate={reduce ? undefined : { x: reverse ? ["-50%", "0%"] : ["0%", "-50%"] }}
        transition={{ duration: 24, ease: "linear", repeat: Infinity }}
      >
        {group}
        {group}
      </motion.div>
    </motion.div>
  );
}

/* ---------- Intro ---------- */

export default function Intro() {
  const [open, setOpen] = useState(introWillPlay);
  const startedOpen = useRef(open);
  const reduce = !!useReducedMotion();
  const firstName = SITE.name.split(" ").pop() ?? SITE.name;
  const letters = useMemo(() => firstName.split(""), [firstName]);

  const [greet, setGreet] = useState(reduce ? GREETINGS.length - 1 : -1);
  const [settled, setSettled] = useState(reduce); // after the name has landed, letters can react to hover
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);
  // True once the page has really loaded: the Enter button shows up and the intro can be closed.
  const [loaded, setLoaded] = useState(false);
  const loadedRef = useRef(false);
  const warm = useRef<Promise<unknown>>(Promise.resolve());
  const dotRef = useRef<HTMLSpanElement>(null);

  const year = new Date().getFullYear();
  const topTape = useMemo(
    () => [SITE.role, `Portfolio ${year}`, "Available for internships"],
    [year],
  );

  // The full stop lands after the last letter.
  const dotAt = NAME_AT + letters.length * LETTER_STEP + 0.05;

  // Stickers lean toward the cursor, and so does the name.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 120, damping: 18 });
  const sy = useSpring(py, { stiffness: 120, damping: 18 });
  const tiltY = useTransform(sx, [-0.5, 0.5], [-7, 7]);
  const tiltX = useTransform(sy, [-0.5, 0.5], [5, -5]);
  const glowX = useTransform(sx, (v) => v * 520);
  const glowY = useTransform(sy, (v) => v * 360);

  // The loading counter: climbs towards 92, then fills to 100 once the page has loaded.
  const count = useMotionValue(0);
  const countText = useTransform(count, (v) => String(Math.round(v)).padStart(3, "0"));

  const close = useCallback(() => {
    markIntroSeen();
    setOpen(false);
  }, []);

  useEffect(() => {
    loadedRef.current = loaded;
  }, [loaded]);

  // Start the heavy loading while the intro plays (or a moment after load if there is no intro).
  // Keep the result, so the Enter button can wait for it if warmUp returns a promise.
  useEffect(() => {
    warm.current = Promise.resolve(warmUp(startedOpen.current ? "now" : "idle")).catch(() => undefined);
  }, []);

  // Work out when the page has loaded: the animation has played for a minimum time, the window
  // "load" event has fired, the fonts are ready and warmUp is done. Capped, so it never hangs.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const timers: number[] = [];
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timers.push(window.setTimeout(resolve, ms));
      });

    const minShow = wait(reduce ? 600 : (dotAt + 0.9) * 1000);
    const pageLoaded = new Promise<void>((resolve) => {
      if (document.readyState === "complete") resolve();
      else window.addEventListener("load", () => resolve(), { once: true });
    });
    const fontsReady: Promise<unknown> = document.fonts ? document.fonts.ready : Promise.resolve();
    const everything = Promise.all([pageLoaded, fontsReady, warm.current]);
    const capped = Promise.race([everything, wait(LOAD_CAP_MS)]);

    void Promise.all([minShow, capped]).then(() => {
      if (alive) setLoaded(true);
    });

    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [open, reduce, dotAt]);

  // While open: lock scrolling and allow keyboard entry (only once the page has loaded).
  useEffect(() => {
    if (!open) return;

    getLenis()?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault(); // Space would otherwise scroll the page as the intro closes
      if (loadedRef.current) close();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      getLenis()?.start();
    };
  }, [open, close]);

  // Counter
  useEffect(() => {
    if (!open) return;
    const controls = loaded
      ? animate(count, 100, { duration: reduce ? 0 : 0.4, ease: "easeOut" })
      : animate(count, 92, { duration: reduce ? 0 : dotAt + 0.9, ease: [0.2, 0.6, 0.3, 1] });
    return () => controls.stop();
  }, [open, reduce, loaded, dotAt, count]);

  // Greeting: cycles through the list and stays on the last one.
  useEffect(() => {
    if (!open || reduce) return;
    const timers = GREETINGS.map((_, i) =>
      window.setTimeout(() => setGreet(i), GREET_START + i * GREET_STEP),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [open, reduce]);

  // Burst confetti from where the full stop actually is.
  useEffect(() => {
    if (!open || reduce) return;
    const t1 = window.setTimeout(() => {
      const r = dotRef.current?.getBoundingClientRect();
      if (r) setBurst({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    }, (dotAt + 0.2) * 1000);
    const t2 = window.setTimeout(() => setSettled(true), (dotAt + 0.6) * 1000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [open, reduce, dotAt]);

  // Made once when the intro mounts (see makeParticles above).
  const [particles] = useState(makeParticles);

  // Tell the page it may animate. Slightly after the curtain starts lifting if the intro played.
  useEffect(() => {
    if (open) return;
    const t = window.setTimeout(markIntroReady, startedOpen.current ? 650 : 0);
    return () => window.clearTimeout(t);
  }, [open]);

  const current = greet >= 0 ? GREETINGS[greet] : null;

  return (
    <AnimatePresence>
      {/* Two layers sit behind the paper and follow it up: orange, then ink. */}
      {open && (
        <motion.div
          key="intro-ink"
          aria-hidden="true"
          className="fixed inset-0 z-[298] bg-ink"
          exit={{ y: "-100%", transition: { duration: 0.85, ease, delay: 0.14 } }}
        />
      )}
      {open && (
        <motion.div
          key="intro-edge"
          aria-hidden="true"
          className="fixed inset-0 z-[299] bg-signal"
          exit={{ y: "-100%", transition: { duration: 0.85, ease, delay: 0.07 } }}
        />
      )}
      {open && (
        <motion.div
          key="intro"
          role="dialog"
          aria-modal="true"
          aria-label="Welcome"
          className="fixed inset-0 z-[300] flex flex-col items-center justify-center overflow-hidden bg-paper pb-8"
          style={{
            backgroundImage: "radial-gradient(rgba(20,17,15,0.07) 1.5px, transparent 1.5px)",
            backgroundSize: "24px 24px",
          }}
          exit={{ y: "-100%", transition: { duration: 0.85, ease } }}
          onPointerMove={(e) => {
            if (reduce) return;
            px.set(e.clientX / window.innerWidth - 0.5);
            py.set(e.clientY / window.innerHeight - 0.5);
          }}
        >
          {/* A soft orange glow that drifts with the cursor */}
          {!reduce && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 -ml-[20rem] -mt-[20rem] h-[40rem] w-[40rem] rounded-full"
              style={{
                x: glowX,
                y: glowY,
                background: "radial-gradient(circle, rgba(255,90,31,0.16) 0%, rgba(255,90,31,0) 65%)",
              }}
            />
          )}

          {/* Tapes: they cross the screen above and below the name */}
          <Tape
            items={topTape}
            className="top-10 bg-ink text-paper"
            style={{ rotate: -2 }}
            from="left"
            delay={0.1}
            reduce={reduce}
          />
          <Tape
            items={TAPE_EXTRA}
            className="bottom-[4.75rem] bg-signal text-ink"
            style={{ rotate: 1.5 }}
            from="right"
            reverse
            delay={0.25}
            reduce={reduce}
          />

          {/* Stickers pasted near the edges */}
          <div className="absolute left-[6%] top-[30%] hidden md:block" aria-hidden="true">
            <Sticker delay={0.9} rotate={14} depth={70} sx={sx} sy={sy} float={4} reduce={reduce}>
              <StarSticker size={64} />
            </Sticker>
          </div>
          <div className="absolute right-[7%] top-[58%] hidden md:block" aria-hidden="true">
            <Sticker delay={1.1} rotate={-12} depth={-60} sx={sx} sy={sy} float={3.6} reduce={reduce}>
              <SparkSticker size={72} />
            </Sticker>
          </div>
          <div className="absolute right-[10%] top-[20%] hidden md:block" aria-hidden="true">
            <Sticker delay={1.3} rotate={8} depth={50} sx={sx} sy={sy} float={4.4} reduce={reduce}>
              <SpinBadge size={96} />
            </Sticker>
          </div>

          {/* Main stickers */}
          <div className="flex items-end justify-center gap-2 md:gap-5" aria-hidden="true">
            <Sticker delay={0.2} rotate={-10} depth={30} sx={sx} sy={sy} float={3.2} reduce={reduce}>
              <FaceSticker size={96} />
            </Sticker>
            <Sticker delay={0.45} rotate={8} depth={44} sx={sx} sy={sy} float={3.8} reduce={reduce}>
              <StarSticker size={120} />
            </Sticker>
            <Sticker delay={0.7} rotate={-6} depth={26} sx={sx} sy={sy} float={3.4} reduce={reduce}>
              <SparkSticker size={90} />
            </Sticker>
          </div>

          {/* Greeting: cycles, then lands on "I'm" */}
          <div
            className="relative mt-3 h-[1.9em] w-full overflow-hidden text-center font-display text-[clamp(1.5rem,4.5vw,3.25rem)] font-semibold leading-[1.9]"
            aria-hidden="true"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {current && (
                <motion.span
                  key={greet}
                  className="absolute inset-x-0 block"
                  initial={reduce ? false : { y: "100%", opacity: 0 }}
                  animate={{ y: "0%", opacity: 1 }}
                  exit={{ y: "-100%", opacity: 0 }}
                  transition={{ type: "spring", stiffness: 160, damping: 24 }}
                >
                  {current.t}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          {/* The language of the current greeting */}
          <p
            aria-hidden="true"
            className="h-4 font-mono text-[10px] uppercase tracking-widest opacity-60"
          >
            {current?.lang ?? ""}
          </p>

          {/* Name: letters drop in one by one, the full stop is stamped on, the row shudders */}
          <div className="mt-1" style={{ perspective: 1200 }}>
            <motion.div
              className="flex items-end justify-center font-display text-[clamp(4rem,17vw,14rem)] font-extrabold leading-[0.9] tracking-tight"
              style={reduce ? undefined : { rotateX: tiltX, rotateY: tiltY }}
              animate={burst && !reduce ? { x: [0, -5, 4, -2, 0], y: [0, 3, 0] } : undefined}
              transition={{ duration: 0.35 }}
            >
              <span className="sr-only">{firstName}.</span>
              {letters.map((ch, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className={`-mx-[0.05em] -mb-[0.3em] -mt-[0.14em] block px-[0.05em] pb-[0.3em] pt-[0.14em] ${
                    settled ? "" : "overflow-hidden"
                  }`}
                >
                  <motion.span
                    className="block"
                    initial={reduce ? false : { y: "140%", rotate: 10 }}
                    animate={{ y: "0%", rotate: 0 }}
                    transition={{
                      type: "spring",
                      stiffness: 220,
                      damping: 17,
                      delay: NAME_AT + i * LETTER_STEP,
                    }}
                    whileHover={
                      settled && !reduce
                        ? {
                            y: "-6%",
                            rotate: -4,
                            scale: 1.05,
                            transition: { type: "spring", stiffness: 400, damping: 14 },
                          }
                        : undefined
                    }
                  >
                    {ch}
                  </motion.span>
                </span>
              ))}
              <motion.span
                ref={dotRef}
                aria-hidden="true"
                className="block text-signal"
                initial={reduce ? false : { scale: 3, opacity: 0, rotate: -40 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 14, delay: dotAt }}
              >
                .
              </motion.span>
            </motion.div>
          </div>

          {/* A hand-drawn underline that scribbles itself in after the full stop */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 18"
            className="-mt-2 w-[min(60vw,28rem)] overflow-visible"
            fill="none"
          >
            <motion.path
              d="M4 11 C 50 2, 100 16, 150 8 S 250 14, 300 6 S 340 10, 356 5"
              className="stroke-signal"
              strokeWidth="6"
              strokeLinecap="round"
              initial={reduce ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.6, delay: dotAt + 0.35, ease: "easeOut" }}
            />
          </svg>

          <motion.p
            className="mt-2 font-mono text-xs uppercase tracking-widest"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: dotAt + 0.3 }}
          >
            {SITE.role}
          </motion.p>

          {/* The Enter button. Its space is always reserved, so nothing jumps when it pops in. */}
          <div className="mt-5 flex h-14 items-center justify-center">
            {loaded && (
              <motion.button
                type="button"
                onClick={close}
                initial={reduce ? false : { scale: 0.4, opacity: 0, y: 16 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 16 }}
                whileHover={reduce ? undefined : { scale: 1.06 }}
                whileTap={reduce ? undefined : { scale: 0.94 }}
                className="group inline-flex items-center gap-2 rounded-full border-2 border-ink bg-signal px-8 py-3 font-mono text-sm font-bold uppercase tracking-widest text-ink shadow-[4px_4px_0_0_var(--color-ink)]"
              >
                Enter
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </motion.button>
            )}
          </div>

          {/* Confetti from the full stop */}
          {burst && !reduce && (
            <div
              className="pointer-events-none absolute"
              style={{ left: burst.x, top: burst.y }}
              aria-hidden="true"
            >
              {particles.map((p, i) =>
                p.kind === "star" ? (
                  <motion.span
                    key={i}
                    className="absolute font-display leading-none"
                    style={{ left: -p.size, top: -p.size, fontSize: p.size * 2, color: p.color }}
                    initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
                    animate={{
                      x: p.dx,
                      y: p.dy,
                      scale: [0.3, 1, 0.2],
                      opacity: [1, 1, 0],
                      rotate: p.spin,
                    }}
                    transition={{ duration: 1.05, ease: "easeOut" }}
                  >
                    ✦
                  </motion.span>
                ) : (
                  <motion.span
                    key={i}
                    className={`absolute border-2 border-ink ${p.kind === "round" ? "rounded-full" : "rounded-[3px]"}`}
                    style={{
                      width: p.size,
                      height: p.size,
                      left: -p.size / 2,
                      top: -p.size / 2,
                      background: p.color,
                    }}
                    initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
                    animate={{
                      x: p.dx,
                      y: p.dy,
                      scale: [0.3, 1, 0.2],
                      opacity: [1, 1, 0],
                      rotate: p.spin,
                    }}
                    transition={{ duration: 0.95, ease: "easeOut" }}
                  />
                ),
              )}
            </div>
          )}

          {/* Loading counter */}
          <p
            aria-hidden="true"
            className="absolute bottom-6 left-6 font-mono text-xs uppercase tracking-widest"
          >
            {loaded ? "Loaded" : "Loading"}{" "}
            <motion.span className="tabular-nums">{countText}</motion.span>%
          </p>

          {/* Keyboard hint, shown once Enter is available */}
          {loaded && (
            <span
              aria-hidden="true"
              className="absolute bottom-6 right-6 hidden font-mono text-[10px] uppercase tracking-widest opacity-50 md:block"
            >
              or press Enter
            </span>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}