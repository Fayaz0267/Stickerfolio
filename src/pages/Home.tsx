import { Fragment, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import PageTransition from "../components/PageTransition";
import ToolsMarquee from "../components/Marquee";
import NowNote from "../components/NowNote";
import AboutSection from "../components/AboutSection";
import ExpertiseSection from "../components/ExpertiseSection";
import WorkSection from "../components/WorkSection";
import HowIWork from "../components/HowIWork";
import ContactSection from "../components/ContactSection";
import HeroDepth from "../components/HeroDepth";
import Stage from "../components/Stage";
import PhotoBubble from "../components/PhotoBubble";
import SpinBadge from "../components/SpinBadge";
import DraggableSticker from "../components/stickers/DraggableSticker";
import {
  FaceSticker,
  PillSticker,
  SparkSticker,
  StarSticker,
} from "../components/stickers/shapes";
import { SITE } from "../content/site";
import { useSeo } from "../lib/useSeo";
import { introFresh, useIntroReady } from "../lib/intro";
import { scrollToId } from "../lib/scrollTo";
import { useMedia } from "../lib/useMedia";

/*
  What's new in the hero
  ----------------------
  1. A typed "now" line under the one-liner that cycles through what you're up to.
  2. The headline ripples now and then, and whenever you click it.
*/

const rise = { type: "spring", stiffness: 90, damping: 20 } as const;

// Headline thickness: a soft offset shadow behind the letters.
const EXTRUDE = Array.from(
  { length: 1 },
  (_, i) => `${((i + 1) * 0.022).toFixed(3)}em ${((i + 1) * 0.022).toFixed(3)}em 0 rgba(20,17,15,0.18)`,
).join(", ");

// The headline text, kept in one place.
const LINE1 = "I design it.";
const LINE2 = "I build it";
const ACCENT = ".";

// Typed under the one-liner. Edit freely.
const NOW_LINES = [
  "Exploring AI agents and their safeguards",
  "Learning smart contracts on Algorand",
  "Open to internships and freelance work",
];

type Glyph = { ch: string; accent: boolean; i: number };
type Mark = { word: string; kind: "highlight" | "underline"; delay: number };

type Spec = {
  key: string;
  depth: number;
  float: [number, number];
  className: string;
  rotate: number;
  delay: number;
  node: ReactNode;
  decorative?: boolean;
  bare?: boolean;
};

function HoverGlyph({ glyph, flip }: { glyph: Glyph; flip: boolean }) {
  return (
    <motion.span
      className={`inline-block ${glyph.accent ? "text-signal" : ""}`}
      whileHover={{ y: "-7%", rotate: flip ? 5 : -5, scale: 1.06 }}
      transition={{ type: "spring", stiffness: 320, damping: 12 }}
    >
      {glyph.ch}
    </motion.span>
  );
}

function MarkBar({ mark, reduce }: { mark: Mark; reduce: boolean }) {
  const highlight = mark.kind === "highlight";
  return (
    <motion.span
      aria-hidden="true"
      className={`absolute left-[-2%] right-[-2%] origin-left ${
        highlight ? "bottom-[10%] h-[36%] bg-signal" : "bottom-[4%] h-[5%] bg-ink"
      }`}
      // z floats the bar behind the letters in real 3D, so it shifts against them as the headline tilts.
      style={{ zIndex: -1, z: -40 }}
      initial={reduce ? { opacity: 0 } : { scaleX: 0 }}
      animate={reduce ? { opacity: 1 } : { scaleX: 1 }}
      transition={
        reduce
          ? { duration: 0.3, delay: mark.delay }
          : { type: "spring", stiffness: 70, damping: 16, delay: mark.delay }
      }
    />
  );
}

type LineProps = {
  text: string;
  accent?: string;
  delay: number;
  reduce: boolean;
  hover: boolean;
  shift: MotionValue<string>;
  mark?: Mark;
  /** Changes whenever the headline should ripple. */
  wave?: number;
  /** Seconds to wait before this line's ripple, so the second line follows the first. */
  waveBase?: number;
};

function Line({
  text,
  accent,
  delay,
  reduce,
  hover,
  shift,
  mark,
  wave = 0,
  waveBase = 0,
}: LineProps) {
  // Group glyphs into words so a line can only wrap between words.
  const words: Glyph[][] = [[]];
  let count = 0;
  [...text].forEach((ch) => {
    if (ch === " ") words.push([]);
    else words[words.length - 1].push({ ch, accent: false, i: count++ });
  });
  if (accent) words[words.length - 1].push({ ch: accent, accent: true, i: count++ });

  const renderGlyph = (g: Glyph, wi: number) => {
    const letter = hover ? (
      <HoverGlyph glyph={g} flip={(wi + g.i) % 2 === 1} />
    ) : (
      <span className={g.accent ? "text-signal" : undefined}>{g.ch}</span>
    );

    if (reduce) return <Fragment key={g.i}>{letter}</Fragment>;

    return (
      <motion.span
        key={g.i}
        className="inline-block"
        initial={{ opacity: 0, y: 70, rotate: (g.i % 2 ? 1 : -1) * 14, scale: 0.6 }}
        animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
        transition={{
          type: "spring",
          stiffness: 260,
          damping: 14,
          delay: delay + g.i * 0.035,
        }}
      >
        {/* The key restarts this ripple every time `wave` changes. */}
        <motion.span
          key={wave}
          className="inline-block"
          animate={
            wave > 0 ? { y: [0, -18, 0], rotate: [0, (g.i % 2 ? 1 : -1) * 6, 0] } : undefined
          }
          transition={{ duration: 0.7, ease: "easeOut", delay: waveBase + g.i * 0.04 }}
        >
          {letter}
        </motion.span>
      </motion.span>
    );
  };

  return (
    <motion.span
      aria-hidden="true"
      className="block"
      style={{ x: shift, transformStyle: "preserve-3d" }}
      initial={reduce ? { opacity: 0 } : undefined}
      animate={reduce ? { opacity: 1 } : undefined}
      transition={reduce ? { duration: 0.3, delay } : undefined}
    >
      {words.map((word, wi) => {
        const bare = word.map((g) => g.ch).join("");
        const marked = mark !== undefined && bare === mark.word;
        return (
          <Fragment key={wi}>
            {wi > 0 && " "}
            <span className="relative inline-block whitespace-nowrap [transform-style:preserve-3d]">
              {marked && mark && <MarkBar mark={mark} reduce={reduce} />}
              {word.map((g) => renderGlyph(g, wi))}
            </span>
          </Fragment>
        );
      })}
    </motion.span>
  );
}

/** Types a line, holds it, deletes it, then moves to the next. */
function useTypewriter(lines: string[], run: boolean, reduce: boolean) {
  const [text, setText] = useState(reduce ? lines[0] : "");

  useEffect(() => {
    if (!run || reduce) return;
    let li = 0;
    let ci = 0;
    let dir: 1 | -1 = 1;
    let id = 0;

    const tick = () => {
      const line = lines[li];
      ci += dir;
      setText(line.slice(0, ci));
      let wait = dir === 1 ? 38 : 16;
      if (dir === 1 && ci >= line.length) {
        dir = -1;
        wait = 2000;
      } else if (dir === -1 && ci <= 0) {
        dir = 1;
        li = (li + 1) % lines.length;
        wait = 350;
      }
      id = window.setTimeout(tick, wait);
    };

    id = window.setTimeout(tick, 600);
    return () => window.clearTimeout(id);
  }, [lines, run, reduce]);

  return text;
}

export default function Home() {
  const heroRef = useRef<HTMLElement>(null);
  useSeo();
  const reduce = !!useReducedMotion();
  const canDrag = useMedia("(hover: hover) and (pointer: fine) and (min-width: 768px)");
  // Wide landscape screens get the scattered stickers; everything else gets the compact set.
  const scatter = useMedia("(min-width: 1024px) and (min-aspect-ratio: 5/4)");
  const tablet = useMedia("(min-width: 768px)");
  const z = tablet ? 1.35 : 1;
  const location = useLocation();
  const navigate = useNavigate();

  // The hero animates only once the intro (if any) is done.
  const ready = useIntroReady();
  // Right after the intro the curtain is already gone, so stagger faster.
  const [k] = useState(() => (introFresh() ? 0.45 : 1));
  const t = (seconds: number) => seconds * k;

  // --- Hero motion: pointer position, scroll progress, cursor glow ---
  const letterHover = canDrag && !reduce;
  const pointerOn = canDrag && !reduce;
  const scrollOn = !reduce;

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const zero = useMotionValue(0);
  const gx = useMotionValue(0);
  const gy = useMotionValue(0);
  const glowX = useSpring(gx, { stiffness: 60, damping: 20 });
  const glowY = useSpring(gy, { stiffness: 60, damping: 20 });
  const glowSeen = useRef(false);
  const [glow, setGlow] = useState(false);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const progress = scrollOn ? scrollYProgress : zero;

  const line1X = useTransform(progress, [0, 1], ["0vw", "-16vw"]);
  const line2X = useTransform(progress, [0, 1], ["0vw", "16vw"]);
  const headOpacity = useTransform(progress, [0, 0.75], [1, 0]);
  const glowOpacity = useTransform(progress, [0, 0.6], [1, 0]);
  const cueOpacity = useTransform(progress, [0, 0.12], [1, 0]);

  // The headline tilts in space toward the cursor.
  const tiltY = useSpring(
    useTransform(mx, (v) => v * 7),
    { stiffness: 90, damping: 18 },
  );
  const tiltX = useSpring(
    useTransform(my, (v) => -v * 5),
    { stiffness: 90, damping: 18 },
  );

  useEffect(() => {
    if (!pointerOn) {
      mx.set(0);
      my.set(0);
      return;
    }
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth) * 2 - 1);
      my.set((e.clientY / window.innerHeight) * 2 - 1);

      const rect = heroRef.current?.getBoundingClientRect();
      if (rect) {
        const gxNow = e.clientX - rect.left;
        const gyNow = e.clientY - rect.top;
        if (!glowSeen.current) {
          // First move: start the glow at the pointer instead of sweeping in from a corner.
          glowX.jump(gxNow);
          glowY.jump(gyNow);
          glowSeen.current = true;
        }
        gx.set(gxNow);
        gy.set(gyNow);
        setGlow(true);
      }
    };
    const onLeave = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        mx.set(0);
        my.set(0);
      }
    };
    window.addEventListener("pointermove", onMove);
    document.addEventListener("mouseout", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseout", onLeave);
    };
  }, [pointerOn, mx, my, gx, gy, glowX, glowY]);

  // --- Headline ripple: every so often, and whenever it is clicked ---
  const [wave, setWave] = useState(0);
  useEffect(() => {
    if (!ready || reduce) return;
    const id = window.setInterval(() => setWave((w) => w + 1), 9000);
    return () => window.clearInterval(id);
  }, [ready, reduce]);

  const typed = useTypewriter(NOW_LINES, ready, reduce);

  const depth = { mx, my, progress };

  // --- Sticker layouts ---
  const photo: Spec = {
    key: "photo",
    depth: 0.8,
    float: [6.5, 0.4],
    className: scatter
      ? "right-[5%] top-[12%]"
      : "right-[7%] top-[6.5rem] md:right-[9%] md:top-[7.5rem]",
    rotate: -6,
    delay: 1.4,
    node: <PhotoBubble src="/me.webp" />,
    decorative: false,
  };

  const specs: Spec[] = scatter
    ? [
        photo,
        {
          key: "star",
          depth: 1.2,
          float: [5.5, 1.1],
          className: "right-[23%] top-[17%]",
          rotate: 10,
          delay: 1.15,
node: <StarSticker size={110} />,          bare: true,

        },
        {
          key: "spark",
          depth: 1.4,
          float: [7, 0.7],
          className: "right-[7%] top-[50%]",
          rotate: 14,
          delay: 1.45,
          node: <SparkSticker size={90} />,
        },
        {
          key: "face",
          depth: 1,
          float: [6, 1.8],
          className: "right-[22%] top-[56%]",
          rotate: -12,
          delay: 1.3,
          node: <FaceSticker size={100} />,
        },
        {
          key: "location",
          depth: 0.6,
          float: [7.5, 0.2],
          className: "right-[5%] top-[76%]",
          rotate: -5,
          delay: 1.55,
          node: <PillSticker tone="signal">{SITE.location}</PillSticker>,
        },
        {
          key: "role",
          depth: 0.5,
          float: [6.8, 1.4],
          className: "right-[22%] top-[78%]",
          rotate: 4,
          delay: 1.65,
          node: <PillSticker>Full-stack + UI/UX</PillSticker>,
        },
      ]
    : [
        photo,
        {
          key: "star",
          depth: 1.2,
          float: [5.5, 1.1],
          className: "left-[5%] top-[7.5rem] md:left-[8%] md:top-[9rem]",
          rotate: 10,
          delay: 1.15,
          node: <StarSticker size={Math.round(78 * z)} />,
          bare: true,
        },
        {
          key: "face",
          depth: 1,
          float: [6, 1.8],
          className: "left-[28%] top-[9.5rem] md:left-[26%] md:top-[18rem]",
          rotate: -12,
          delay: 1.3,
          node: <FaceSticker size={Math.round(66 * z)} />,
        },
        {
          key: "spark",
          depth: 1.4,
          float: [7, 0.7],
          className: "right-[9%] top-[16.75rem] md:right-[10%] md:top-[19rem]",
          rotate: 14,
          delay: 1.45,
          node: <SparkSticker size={Math.round(56 * z)} />,
        },
        {
          key: "location",
          depth: 0.6,
          float: [7.5, 0.2],
          className: "left-[5%] top-[15.5rem] md:left-[8%] md:top-[24rem]",
          rotate: -5,
          delay: 1.55,
          node: <PillSticker tone="signal">{SITE.location}</PillSticker>,
        },
      ];

  const sealClass = scatter
    ? "right-[14%] top-[31%]"
    : "left-[55%] top-[14rem] md:left-[52%] md:top-[20rem]";
  const sealSize = scatter ? 128 : Math.round(77 * z);

  // Arriving from another page via a nav link: scroll to the requested section once,
  // then clear the request so a reload doesn't repeat it.
  useEffect(() => {
    const id = (location.state as { scrollTo?: string } | null)?.scrollTo;
    if (!id) return;
    const timer = window.setTimeout(() => {
      scrollToId(id);
      navigate(location.pathname, { replace: true, state: null });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [location.state, location.pathname, navigate]);

  const layoutKey = scatter ? "scatter" : "compact";

  return (
    <PageTransition>
      <section
        ref={heroRef}
        className={`relative flex flex-col justify-end overflow-hidden px-6 pb-12 pt-28 md:px-10 ${
          scatter
            ? "min-h-[100svh]"
            : "min-h-[max(100svh,44rem)] md:min-h-[max(100svh,56rem)]"
        }`}
      >
        {/* Soft glow that trails the cursor, behind everything */}
        {pointerOn && glow && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            <motion.div
              className="absolute left-0 top-0 -ml-[19rem] -mt-[19rem] h-[38rem] w-[38rem] rounded-full"
              style={{
                x: glowX,
                y: glowY,
                opacity: glowOpacity,
                background:
                  "radial-gradient(circle, rgba(255,90,31,0.12) 0%, rgba(255,90,31,0) 65%)",
              }}
            />
          </motion.div>
        )}

        {ready && (
          <>
            {/* Stickers sit on layers above the headline, so they can always be grabbed. */}
            {specs.map((s) => (
              <HeroDepth
                key={`${layoutKey}-${s.key}`}
                {...depth}
                depth={s.depth}
                floatSeconds={s.float[0]}
                floatDelay={s.float[1]}
                className={s.className}
              >
                <DraggableSticker
                  constraintsRef={heroRef}
                  canDrag={canDrag && !s.bare}
                  reduce={reduce}
                  rotate={s.rotate}
                  delay={t(s.delay)}
                  decorative={s.decorative ?? true}
                >
                  {s.node}
                </DraggableSticker>
              </HeroDepth>
            ))}

            {/* Rotating seal across the photo's lower-left corner */}
            <HeroDepth
              key={`${layoutKey}-seal`}
              {...depth}
              depth={0.9}
              floatSeconds={8}
              floatDelay={0.9}
              className={sealClass}
            >
              <motion.div
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0, rotate: -40 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={
                  reduce
                    ? { duration: 0.3, delay: t(1.7) }
                    : { type: "spring", stiffness: 160, damping: 14, delay: t(1.7) }
                }
              >
                <SpinBadge size={sealSize} />
              </motion.div>
            </HeroDepth>

            <motion.p
              className="font-mono text-xs uppercase tracking-widest"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: t(0.5) }}
            >
              {SITE.name} &mdash; {SITE.role}
            </motion.p>

            <div className="relative z-10 mt-6" style={{ perspective: 1400 }}>
              <motion.h1
                aria-label="I design it. I build it."
                className="font-display text-[clamp(3.5rem,13vw,15rem)] font-extrabold leading-[0.96] tracking-tight"
                style={{
                  opacity: headOpacity,
                  rotateX: tiltX,
                  rotateY: tiltY,
                  transformStyle: "preserve-3d",
                  transformOrigin: "30% 60%",
                  textShadow: EXTRUDE,
                  willChange: "transform",
                }}
                onClick={() => {
                  if (!reduce) setWave((w) => w + 1);
                }}
              >
                <Line
                  text={LINE1}
                  delay={t(0.55)}
                  reduce={reduce}
                  hover={letterHover}
                  shift={line1X}
                  wave={wave}
                  mark={{ word: "design", kind: "highlight", delay: t(1.25) }}
                />
                <Line
                  text={LINE2}
                  accent={ACCENT}
                  delay={t(0.7)}
                  reduce={reduce}
                  hover={letterHover}
                  shift={line2X}
                  wave={wave}
                  waveBase={0.5}
                  mark={{ word: "build", kind: "underline", delay: t(1.45) }}
                />
              </motion.h1>
            </div>

            {/* TODO: refine this one-line positioning */}
            <motion.p
              className="relative z-10 mt-8 max-w-xl text-lg md:text-xl"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                reduce ? { duration: 0.3, delay: t(0.95) } : { ...rise, delay: t(0.95) }
              }
            >
              Full-stack developer who designs the interface and builds the system
              behind it.
            </motion.p>

            {/* A line that types itself: what I'm up to right now */}
            <motion.p
              className="relative z-10 mt-4 font-mono text-xs uppercase tracking-widest md:text-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: t(1.3) }}
            >
              <span className="sr-only">Right now: {NOW_LINES.join(". ")}.</span>
              <span aria-hidden="true">
                <span className="text-signal">Now &rarr;</span> {typed}
                <span className="ml-1 inline-block h-[1em] w-[2px] translate-y-[0.15em] bg-ink motion-safe:animate-pulse" />
              </span>
            </motion.p>

            {/* Scroll cue: wide screens only, fades once scrolling starts */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-6 left-1/2 hidden -translate-x-1/2 lg:block"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: t(2) }}
            >
              <motion.div style={{ opacity: cueOpacity }}>
                <span className="flex items-center gap-2 rounded-full border-2 border-ink bg-paper px-4 py-2 font-mono text-[11px] uppercase tracking-widest shadow-[3px_3px_0_0_var(--color-ink)] motion-safe:animate-bounce">
                  Scroll <span>↓</span>
                </span>
              </motion.div>
            </motion.div>
          </>
        )}
      </section>

      <ToolsMarquee />
      <AboutSection />
      <Stage><NowNote /></Stage>
      <Stage><ExpertiseSection /></Stage>
      <WorkSection />
      <HowIWork />
      <Stage><ContactSection /></Stage>
    </PageTransition>
  );
}
