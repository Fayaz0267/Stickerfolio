import { useEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import { CASE_STUDIES, EXPERTISE } from "../content/site";
import type { CaseStudy, ExpertiseItem } from "../content/site";
import { useMedia } from "../lib/useMedia";
import Reveal from "./Reveal";
import WordReveal from "./WordReveal";
import { AiVisual, StackVisual, UiVisual } from "./expertise/Visuals";
import { FaceSticker, SparkSticker, StarSticker } from "./stickers/shapes";

/*
  Your design, kept as it was: the live panels, the tilt and glare, the big index number, the
  stickers, the tags, the "Seen in" links and the slide-in from the sides. Added on top:

  1. A band of light sweeps across each live panel when the card first appears, and again on hover.
  2. The big faint number slides against the cursor, so it sits behind the card like a layer.
  3. The sticker floats, then spins and swells when you hover the card.
  4. The tags hop in a quick wave when the cursor enters the card.
  5. On wide screens the three cards drift at slightly different speeds as you scroll.
  Plus: the arrow on each "Seen in" link nudges forward on hover.
*/

const pad = (n: number) => String(n).padStart(2, "0");

const TONES = ["bg-paper text-ink", "bg-signal text-ink", "bg-paper text-ink"];
const STICKERS = [FaceSticker, SparkSticker, StarSticker];
const VISUALS = { ui: UiVisual, stack: StackVisual, ai: AiVisual } as const;
const ORDER = ["ui", "stack", "ai"] as const;
const DEPTHS = [0.8, 1.3, 1]; // how far each card drifts against the scroll

const SWEEP =
  "linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)";

function Card({ item, i, total }: { item: ExpertiseItem; i: number; total: number }) {
  const reduce = !!useReducedMotion();
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const tiltOn = fine && !reduce;

  const ref = useRef<HTMLElement>(null);
  // Not "once": the looping panel pauses when the card is off screen.
  const live = useInView(ref, { margin: "0px 0px -8% 0px" });
  const [seen, setSeen] = useState(false);
  const [hover, setHover] = useState(false);
  const [wave, setWave] = useState(0); // restarts the tag ripple
  const [sweep, setSweep] = useState(0); // restarts the light sweep
  const swept = useRef(false);

  // Once the card has been on screen it stays "seen". Updated while rendering, not in an effect.
  if (live && !seen) setSeen(true);

  // The first sweep plays once, just after the card scrolls into view.
  useEffect(() => {
    if (!live || swept.current || reduce) return;
    swept.current = true;
    const t = window.setTimeout(() => setSweep((s) => s + 1), 500);
    return () => window.clearTimeout(t);
  }, [live, reduce]);

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotY = useSpring(
    useTransform(px, [0, 1], [-9, 9]),
    { stiffness: 160, damping: 14 },
  );
  const rotX = useSpring(
    useTransform(py, [0, 1], [9, -9]),
    { stiffness: 160, damping: 14 },
  );
  // The big number moves the opposite way to the cursor, a little further than the card does.
  const numX = useSpring(useTransform(px, [0, 1], [16, -16]), { stiffness: 120, damping: 20 });
  const numY = useSpring(useTransform(py, [0, 1], [10, -10]), { stiffness: 120, damping: 20 });
  const gx = useTransform(px, (v) => v * 100);
  const gy = useTransform(py, (v) => v * 100);
  const onSignal = TONES[i % TONES.length].includes("bg-signal");
  const glareColor = onSignal ? "rgba(255,255,255,0.4)" : "rgba(255,90,31,0.16)";
  const glare = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, ${glareColor}, transparent 55%)`;

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (!tiltOn || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
    setHover(false);
  };

  const Sticker = STICKERS[i % STICKERS.length];
  const Visual = VISUALS[item.visual ?? ORDER[i % ORDER.length]];
  const links = (item.seenIn ?? [])
    .map((id) => CASE_STUDIES.find((c) => c.id === id))
    .filter((c): c is CaseStudy => Boolean(c));

  const spring = reduce
    ? ({ duration: 0.2 } as const)
    : ({ type: "spring", stiffness: 220, damping: 16 } as const);

  return (
    <motion.article
      ref={ref}
      className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border-2 border-ink shadow-[5px_5px_0_0_var(--color-ink)] ${TONES[i % TONES.length]}`}
      style={tiltOn ? { rotateX: rotX, rotateY: rotY, transformPerspective: 1000 } : undefined}
      whileHover={tiltOn ? { y: -8 } : undefined}
      transition={spring}
      onPointerMove={onMove}
      onPointerEnter={() => {
        if (!tiltOn) return;
        setHover(true);
        setWave((w) => w + 1);
        setSweep((s) => s + 1);
      }}
      onPointerLeave={onLeave}
    >
      {/* Big index number behind the text */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-5 right-3 select-none font-display text-[9rem] font-extrabold leading-none"
        style={tiltOn ? { x: numX, y: numY } : undefined}
        initial={{ opacity: 0.07 }}
        animate={{ opacity: hover ? 0.13 : 0.07 }}
        transition={{ duration: 0.3 }}
      >
        {pad(i + 1)}
      </motion.span>

      {/* Live panel */}
      <div className="m-4 mb-0">
        <div className="relative h-36 overflow-hidden rounded-2xl border-2 border-ink md:h-40">
          <Visual live={live} />
          {!reduce && (
            <motion.span
              key={sweep}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12"
              style={{ background: SWEEP }}
              initial={{ x: "-120%" }}
              animate={sweep > 0 ? { x: "420%" } : undefined}
              transition={{ duration: 0.9, ease: "easeInOut" }}
            />
          )}
        </div>
      </div>

      <div className="relative flex flex-1 flex-col p-6 pt-5 md:p-8 md:pt-6">
        {/* Number on the left, sticker on the right. Nothing overlaps the panel above. */}
        <div className="flex items-start justify-between gap-4">
          <p className="font-mono text-xs uppercase tracking-widest opacity-70">
            {pad(i + 1)} / {pad(total)}
          </p>
          <motion.div
            aria-hidden="true"
            className="pointer-events-none -mt-1 shrink-0"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0, rotate: -70 }}
            animate={
              seen
                ? { opacity: 1, scale: 1, rotate: i % 2 ? 10 : -10 }
                : undefined
            }
            transition={
              reduce
                ? { duration: 0.3 }
                : { type: "spring", stiffness: 200, damping: 12, delay: 0.5 + i * 0.1 }
            }
          >
            {/* Floats while idle; spins and swells while the card is hovered. */}
            <motion.div
              animate={
                reduce
                  ? undefined
                  : hover
                    ? { rotate: i % 2 ? 18 : -18, scale: 1.2, y: -6 }
                    : { rotate: 0, scale: 1, y: [0, -5, 0] }
              }
              transition={
                hover
                  ? { type: "spring", stiffness: 300, damping: 12 }
                  : {
                      y: { duration: 3 + i * 0.4, repeat: Infinity, ease: "easeInOut" },
                      rotate: { type: "spring", stiffness: 200, damping: 14 },
                      scale: { type: "spring", stiffness: 200, damping: 14 },
                    }
              }
            >
              <Sticker size={56} />
            </motion.div>
          </motion.div>
        </div>

        <h3 className="mt-1 font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">
          <span className="relative inline-block">
            {item.title}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-0 h-[3px] w-full origin-left scale-x-0 bg-current transition-transform duration-500 group-hover:scale-x-100"
            />
          </span>
        </h3>

        <p className="mt-3 text-base leading-snug md:text-lg">{item.text}</p>

        <ul className="mt-5 flex flex-wrap gap-2">
          {item.tags.map((t, k) => (
            <motion.li
              key={t}
              className="rounded-full border-2 border-current px-3 py-1 font-mono text-[11px] uppercase tracking-wider"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0 }}
              animate={seen ? { opacity: 1, scale: 1 } : undefined}
              whileHover={tiltOn ? { y: -3, rotate: k % 2 ? 3 : -3 } : undefined}
              transition={
                reduce
                  ? { duration: 0.3 }
                  : { type: "spring", stiffness: 300, damping: 14, delay: 0.4 + i * 0.1 + k * 0.07 }
              }
            >
              {/* The key restarts this hop each time the cursor enters the card. */}
              <motion.span
                key={wave}
                className="block"
                animate={wave > 0 && !reduce ? { y: [0, -5, 0] } : undefined}
                transition={{ duration: 0.45, delay: k * 0.05, ease: "easeOut" }}
              >
                {t}
              </motion.span>
            </motion.li>
          ))}
        </ul>

        {links.length > 0 && (
          <div className="mt-auto pt-7">
            <p className="font-mono text-[10px] uppercase tracking-widest opacity-70">Seen in</p>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              {links.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/work/${c.id}`}
                    className="group/link inline-flex items-center gap-1 border-b-2 border-current font-display text-lg font-bold leading-tight transition-transform duration-300 hover:-translate-y-0.5"
                  >
                    {c.title}
                    <span
                      aria-hidden="true"
                      className="inline-block transition-transform duration-300 group-hover/link:translate-x-1"
                    >
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Glare that follows the cursor */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20"
        style={{ background: glare }}
        animate={{ opacity: tiltOn && hover ? 1 : 0 }}
        transition={{ duration: 0.25 }}
      />
    </motion.article>
  );
}

/** Each card drifts against the scroll at its own speed, on wide screens. */
function Depth({
  progress,
  depth,
  enabled,
  children,
}: {
  progress: MotionValue<number>;
  depth: number;
  enabled: boolean;
  children: ReactNode;
}) {
  const y = useTransform(progress, [0, 1], [22 * depth, -22 * depth]);
  return (
    <motion.li className="h-full" style={enabled ? { y } : undefined}>
      {children}
    </motion.li>
  );
}

export default function ExpertiseSection() {
  const reduce = !!useReducedMotion();
  const wide = useMedia("(min-width: 1024px)");
  const sides = wide ? (["left", "up", "right"] as const) : (["left", "right"] as const);

  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  if (EXPERTISE.length === 0) return null;

  return (
    <section ref={sectionRef} id="expertise" className="px-6 py-16 md:px-10 md:py-28">
      <Reveal className="mb-10 md:mb-16">
        <p className="font-mono text-xs uppercase tracking-widest">Expertise</p>
        <h2 className="mt-4 font-display text-[clamp(3rem,10vw,9rem)] font-extrabold leading-[0.9] tracking-tight">
          <WordReveal text="What I do" />
        </h2>
        <p className="mt-4 max-w-xl text-lg md:text-xl">
          {EXPERTISE.length} things I do, and where to see each one in action.
        </p>
      </Reveal>

      <ul className="grid gap-12 lg:grid-cols-3 lg:gap-6">
        {EXPERTISE.map((item, i) => (
          <Depth
            key={item.title}
            progress={scrollYProgress}
            depth={DEPTHS[i % DEPTHS.length]}
            enabled={wide && !reduce}
          >
            <Reveal delay={i * 0.1} from={sides[i % sides.length]} className="h-full">
              <Card item={item} i={i} total={EXPERTISE.length} />
            </Reveal>
          </Depth>
        ))}
      </ul>
    </section>
  );
}