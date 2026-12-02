import { Fragment, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent, ReactNode } from "react";
import {
  AnimatePresence,
  animate,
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
import { Plus } from "lucide-react";
import { ABOUT, ABOUT_WORDS, SITE } from "../content/site";
import type { AboutFact } from "../content/site";
import { scrollToId } from "../lib/scrollTo";
import { useMedia } from "../lib/useMedia";
import Reveal from "./Reveal";
import Roll from "./Roll";
import LanyardCard from "./LanyardCard";
import WordReveal from "./WordReveal";
import { SparkSticker, StarSticker } from "./stickers/shapes";

/*
  Layout
  ------
  A dark rounded stage that opens like an iris as you scroll into it.
1. The statement: words light up as you scroll, then a highlighter swipes the key phrase.
2. A huge keyword band crossing the stage.
3. "Deal me in": the facts as a hand of playing cards, dealt from a stack.
4. "Take my card": the 3D lanyard card (with BusinessCard fallback).
5. "The short story": the remaining paragraphs as an editorial list.
*/

const PAPER = "#f4efe6";
const INK = "#14110f";
const DOTS = "radial-gradient(rgba(244,239,230,0.9) 1.3px, transparent 1.6px)";

const HAND_TONES = ["bg-signal text-ink", "bg-paper text-ink", "bg-cobalt text-paper", "bg-paper text-ink"];

const ease: [number, number, number, number] = [0.22, 1, 0.36, 1];
const spring = { type: "spring", stiffness: 300, damping: 18 } as const;

const pad = (n: number) => String(n).padStart(2, "0");
const norm = (w: string) => w.replace(/[.,;:!?]+$/, "");

/** Splits a paragraph into its first sentence and the rest. */
function splitFirst(p: string): [string, string] {
  const m = /^([\s\S]+?[.!?])(?:\s+([\s\S]*))?$/.exec(p.trim());
  if (!m) return [p.trim(), ""];
  return [m[1], (m[2] ?? "").trim()];
}

/** Leans toward the cursor, like the Resume button in the nav. */
function Magnetic({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 220, damping: 16 });
  const y = useSpring(my, { stiffness: 220, damping: 16 });

  const lean = (e: PointerEvent<HTMLElement>) => {
    if (!fine || reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - (r.left + r.width / 2)) * 0.25);
    my.set((e.clientY - (r.top + r.height / 2)) * 0.35);
  };
  const settle = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.span className="inline-flex" style={{ x, y }} onPointerMove={lean} onPointerLeave={settle}>
      {children}
    </motion.span>
  );
}

/** A small mono label with a line that draws out to the right. */
function Label({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <div className="mb-8 flex items-center gap-4">
      <span className="font-mono text-xs uppercase tracking-widest text-signal">{children}</span>
      <motion.span
        aria-hidden="true"
        className="h-px flex-1 origin-left bg-paper/25"
        initial={reduce ? { opacity: 0 } : { scaleX: 0 }}
        whileInView={reduce ? { opacity: 1 } : { scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />
    </div>
  );
}

/* ---------- 1. The statement ---------- */

type LitProps = {
  w: string;
  i: number;
  total: number;
  p: MotionValue<number>;
  barIndex: number | null;
  barCount: number;
  isLastBar: boolean;
};

/** One word: dim until you scroll to it, and a highlighter bar if it is part of the key phrase. */
function LitWord({ w, i, total, p, barIndex, barCount, isLastBar }: LitProps) {
  const from = (i / total) * 0.78;
  const opacity = useTransform(p, [from, Math.min(1, from + 0.1)], [0.16, 1]);
  const bs = 0.8 + (barIndex ?? 0) * (0.14 / Math.max(1, barCount));
  const be = Math.min(1, bs + 0.12);
  const barScale = useTransform(p, [bs, be], [0, 1]);
  const color = useTransform(p, [bs, be], [PAPER, INK]);
  const sparkScale = useTransform(p, [0.96, 1], [0, 1]);
  const marked = barIndex !== null;

  return (
    <span className="relative isolate inline-block">
      {marked && (
        <motion.span
          aria-hidden="true"
          className="absolute bottom-[6%] left-[-0.08em] h-[88%] origin-left bg-signal"
          style={{ zIndex: -1, right: isLastBar ? "-0.06em" : "-0.32em", scaleX: barScale }}
        />
      )}
      {marked && isLastBar && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -top-3 z-10 md:-right-6 md:-top-4"
          style={{ scale: sparkScale, rotate: 12 }}
        >
          <SparkSticker size={30} />
        </motion.span>
      )}
      <motion.span className="inline-block" style={marked ? { opacity, color } : { opacity }}>
        {w}
      </motion.span>
    </span>
  );
}

function Lead({ text, highlight }: { text: string; highlight: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.9", "end 0.55"] });
  const one = useMotionValue(1);
  const p = reduce ? one : scrollYProgress;

  const words = text.split(" ");
  const total = words.length;
  const target = highlight.trim().split(" ").filter(Boolean);

  let start = -1;
  for (let i = 0; target.length > 0 && i + target.length <= total; i++) {
    if (target.every((t, k) => norm(words[i + k]) === t)) {
      start = i;
      break;
    }
  }
  const last = start + target.length - 1;
  const barCount = start >= 0 ? last - start + 1 : 0;

  return (
    <p
      ref={ref}
      className="font-display text-3xl font-bold leading-[1.12] md:text-5xl lg:text-6xl"
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => {
          const marked = start >= 0 && i >= start && i <= last;
          return (
            <Fragment key={i}>
              <LitWord
                w={w}
                i={i}
                total={total}
                p={p}
                barIndex={marked ? i - start : null}
                barCount={barCount}
                isLastBar={marked && i === last}
              />
              {i < total - 1 && " "}
            </Fragment>
          );
        })}
      </span>
    </p>
  );
}

/* ---------- 2. The keyword band ---------- */

function Band() {
  if (ABOUT_WORDS.length === 0) return null;

  const group = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className={`flex shrink-0 items-center ${hidden ? "marquee-dup" : ""}`}>
      {ABOUT_WORDS.map((w, i) => (
        <li key={i} className="flex items-center">
          <span
            className="px-5 font-display text-[clamp(2.75rem,9vw,7.5rem)] font-extrabold uppercase leading-none tracking-tight md:px-8"
            style={
              i % 2
                ? { color: "transparent", WebkitTextStroke: `2px ${PAPER}` }
                : { color: PAPER }
            }
          >
            {w}
          </span>
          <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full bg-signal md:h-5 md:w-5" />
        </li>
      ))}
    </ul>
  );

  return (
    <div
      aria-label="Keywords"
      className="marquee -mx-6 overflow-hidden border-y border-paper/25 py-5 md:-mx-12"
      style={{ transform: "rotate(-1.5deg)" }}
    >
      <div className="marquee-track" style={{ "--marquee-duration": "45s" } as CSSProperties}>
        {Array.from({ length: 4 }, (_, c) => (
          <Fragment key={c}>{group(c > 0)}</Fragment>
        ))}
      </div>
    </div>
  );
}

/* ---------- 3. The hand of cards ---------- */

// Counts up from 0 to `num` once `run` is true. The state only changes inside the animation's
// callback; what is shown before it starts, or with reduced motion, is worked out while rendering.
function useCount(num: number | null, run: boolean, reduce: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (num === null || reduce || !run) return;
    const c = animate(0, num, {
      duration: 1.2,
      ease: "easeOut",
      onUpdate: (v) => setN(Math.round(v)),
    });
    return () => c.stop();
  }, [num, run, reduce]);

  if (num === null) return 0;
  if (reduce) return num;
  return run ? n : 0;
}

type CardProps = {
  fact: AboutFact;
  i: number;
  n: number;
  step: number;
  wide: boolean;
  hotIndex: number | null;
  onHot: (i: number) => void;
  onCool: () => void;
  onToggle: (i: number) => void;
  inView: boolean;
  dealt: boolean;
  reduce: boolean;
};

function HandCard({
  fact,
  i,
  n,
  step,
  wide,
  hotIndex,
  onHot,
  onCool,
  onToggle,
  inView,
  dealt,
  reduce,
}: CardProps) {
  const lastPointer = useRef("keyboard");
  const c = i - (n - 1) / 2;
  const isHot = hotIndex === i;
  const baseX = c * step;
  const baseR = c * (wide ? 8 : 7);
  const baseY = c * c * (wide ? 9 : 5);
  const push = hotIndex === null || isHot ? 0 : Math.sign(i - hotIndex) * (wide ? 60 : 26);

  const m = /^(\d+)([\s\S]*)$/.exec(fact.value);
  const num = m ? Number(m[1]) : null;
  const count = useCount(num, inView, reduce);
  const tone = HAND_TONES[i % HAND_TONES.length];

  const corner = (
    <>
      <span>{pad(i + 1)}</span>
      <span aria-hidden="true">✦</span>
    </>
  );

  return (
    <motion.div
      role="listitem"
      tabIndex={0}
      aria-label={`${fact.label}: ${fact.value}`}
      className="absolute bottom-0 left-1/2 -ml-[4.125rem] h-[11.5rem] w-[8.25rem] cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal md:-ml-[6.5rem] md:h-[17.5rem] md:w-[13rem]"
      style={{ transformOrigin: "50% 100%", zIndex: isHot ? 40 : i }}
      initial={reduce ? false : { x: 0, y: 30, rotate: 0, scale: 0.6, opacity: 0 }}
      animate={
        inView || reduce
          ? {
              x: baseX + push,
              y: baseY + (isHot ? -(wide ? 50 : 30) : 0),
              rotate: isHot ? 0 : baseR,
              scale: isHot ? 1.08 : 1,
              opacity: 1,
            }
          : undefined
      }
      transition={
        reduce
          ? { duration: 0.2 }
          : { type: "spring", stiffness: 190, damping: 17, delay: dealt ? 0 : i * 0.12 }
      }
      onPointerDown={(e) => {
        lastPointer.current = e.pointerType;
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") onHot(i);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") onCool();
      }}
      onClick={() => {
        // A mouse already lifts the card on hover; clicks are for touch and pen.
        if (lastPointer.current !== "mouse") onToggle(i);
      }}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) onHot(i);
      }}
      onBlur={onCool}
    >
      <div
        className={`relative h-full w-full overflow-hidden rounded-2xl border-2 border-ink p-3 shadow-[4px_4px_0_0_var(--color-paper)] md:p-4 ${tone}`}
      >
        <span
          aria-hidden="true"
          className="absolute left-3 top-3 flex flex-col items-center gap-0.5 font-mono text-[10px] leading-none md:left-4 md:top-4 md:text-xs"
        >
          {corner}
        </span>
        <span
          aria-hidden="true"
          className="absolute bottom-3 right-3 flex rotate-180 flex-col items-center gap-0.5 font-mono text-[10px] leading-none md:bottom-4 md:right-4 md:text-xs"
        >
          {corner}
        </span>

        <div className="flex h-full flex-col justify-center px-3 text-center md:px-5">
          <span className="font-mono text-[9px] uppercase tracking-widest opacity-70 md:text-[10px]">
            {fact.label}
          </span>
          {m ? (
            <>
              <span className="mt-2 block font-display text-5xl font-extrabold leading-none tabular-nums md:text-7xl">
                {reduce ? num : count}
              </span>
              <span className="mt-2 line-clamp-3 block text-xs leading-snug md:text-base">
                {m[2].trim()}
              </span>
            </>
          ) : (
            <span className="mt-2 line-clamp-6 block font-display text-base font-bold leading-snug md:text-2xl">
              {fact.value}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function Hand({ facts }: { facts: AboutFact[] }) {
  const reduce = useReducedMotion();
  const wide = useMedia("(min-width: 768px)");
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const [hot, setHot] = useState<number | null>(null);
  const [dealt, setDealt] = useState(false);

  const n = facts.length;
  const step = Math.min(wide ? 150 : 58, (wide ? 640 : 230) / Math.max(1, n - 1));

  // After the deal, hover changes should respond instantly.
  useEffect(() => {
    if (!inView) return;
    const id = window.setTimeout(() => setDealt(true), n * 120 + 900);
    return () => window.clearTimeout(id);
  }, [inView, n]);

  return (
    <div>
      <div
        ref={ref}
        role="list"
        aria-label="Facts"
        className="relative mx-auto h-[15.5rem] w-full max-w-3xl md:h-[24rem]"
      >
        {facts.map((f, i) => (
          <HandCard
            key={f.label}
            fact={f}
            i={i}
            n={n}
            step={step}
            wide={wide}
            hotIndex={hot}
            onHot={setHot}
            onCool={() => setHot(null)}
            onToggle={(k) => setHot((h) => (h === k ? null : k))}
            inView={inView}
            dealt={dealt}
            reduce={reduce ?? false}
          />
        ))}
      </div>
      <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-widest opacity-50">
        {fine ? "Hover a card" : "Tap a card"}
      </p>
    </div>
  );
}

/* ---------- 5. The short story ---------- */

function Chapter({ text, index }: { text: string; index: number }) {
  const reduce = useReducedMotion();
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const [head, more] = splitFirst(text);
  const lit = hover && fine && !reduce;

  return (
    <motion.li
      className={`relative isolate overflow-hidden border-t-2 border-paper/25 transition-colors duration-300 last:border-b-2 ${
        lit ? "text-ink" : "text-paper"
      }`}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: reduce ? 0.3 : 0.6, ease, delay: index * 0.08 }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
    >
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 -z-10 origin-bottom bg-signal"
        initial={false}
        animate={{ scaleY: lit ? 1 : 0 }}
        transition={{ duration: 0.45, ease }}
      />

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="grid w-full grid-cols-[auto_1fr_auto] items-start gap-4 px-2 py-6 text-left md:gap-10 md:px-4 md:py-9"
      >
        <span
          aria-hidden="true"
          className="font-display text-5xl font-extrabold leading-none tabular-nums md:text-8xl"
          style={{ color: "transparent", WebkitTextStroke: `2px ${lit ? INK : PAPER}` }}
        >
          {pad(index + 1)}
        </span>
        <span className="font-display text-xl font-bold leading-snug md:text-4xl">{head}</span>
        {more && (
          <motion.span
            aria-hidden="true"
            className="mt-1 grid h-8 w-8 place-items-center rounded-full border-2 border-current md:h-10 md:w-10"
            animate={{ rotate: open ? 135 : 0 }}
            transition={spring}
          >
            <Plus className="h-4 w-4" />
          </motion.span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && more && (
          <motion.div
            key="more"
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.4, ease }}
          >
            <p className="pb-8 pl-[4.5rem] pr-12 text-base leading-relaxed md:pl-[11rem] md:pr-20 md:text-xl">
              {more}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

/* ---------- The section ---------- */

export default function AboutSection() {
  const reduce = useReducedMotion();
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const sectionRef = useRef<HTMLElement>(null);
  const slabRef = useRef<HTMLDivElement>(null);

  // The iris: the dark stage grows from its top edge as it scrolls into view.
  const { scrollYProgress: enter } = useScroll({
    target: slabRef,
    offset: ["start end", "start 0.3"],
  });
  const radius = useTransform(enter, [0, 1], [0, 175]);
  const clip = useMotionTemplate`circle(${radius}% at 50% 0%)`;

  // One sticker turns slowly as you scroll.
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const starY = useTransform(scrollYProgress, [0, 1], [-20, 120]);
  const starRot = useTransform(scrollYProgress, [0, 1], [-25, 80]);

  // A spotlight of brighter dots follows the cursor.
  const mx = useMotionValue(-999);
  const my = useMotionValue(-999);
  const spot = useMotionTemplate`radial-gradient(circle 230px at ${mx}px ${my}px, #000 0%, transparent 100%)`;
  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (!fine || reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(e.clientX - r.left);
    my.set(e.clientY - r.top);
  };
  const onLeave = () => {
    mx.set(-999);
    my.set(-999);
  };

  const { paragraphs, facts, highlight } = ABOUT;
  if (paragraphs.length === 0 && facts.length === 0) return null;

  const [lead, ...rest] = paragraphs;

  return (
    <section ref={sectionRef} id="about" className="relative px-3 py-8 md:px-5 md:py-14">
      <motion.div
        ref={slabRef}
        className="relative overflow-hidden rounded-[2.25rem] bg-ink text-paper md:rounded-[3.5rem]"
        style={reduce ? undefined : { clipPath: clip }}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        {/* Dots across the stage, brighter near the cursor */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{ backgroundImage: DOTS, backgroundSize: "26px 26px" }}
        />
        {fine && !reduce && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: DOTS,
              backgroundSize: "26px 26px",
              WebkitMaskImage: spot,
              maskImage: spot,
              opacity: 0.7,
            }}
          />
        )}

        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute right-[6%] top-20 z-0 hidden md:block"
          style={reduce ? undefined : { y: starY, rotate: starRot }}
        >
          <StarSticker size={72} />
        </motion.div>

        <div className="relative z-10 px-6 py-16 md:px-12 md:py-28">
          <Reveal className="mb-10 md:mb-16">
            <p className="font-mono text-xs uppercase tracking-widest text-signal">About</p>
            <h2 className="mt-4 font-display text-[clamp(3rem,10vw,9rem)] font-extrabold leading-[0.9] tracking-tight">
              <WordReveal text="About me" />
            </h2>
          </Reveal>

          {/* 1. The statement */}
          {lead && (
            <div className="max-w-6xl">
              <Lead text={lead} highlight={highlight} />

              <Reveal delay={0.1} className="mt-10 flex flex-wrap gap-3">
                <Magnetic>
                  <button
                    type="button"
                    onClick={() => scrollToId("contact")}
                    className="btn btn-primary btn-on-dark btn-lg group"
                  >
                    <Roll>Say hello</Roll>
                    <span
                      aria-hidden="true"
                      className="inline-block transition-transform duration-200 group-hover:translate-x-1"
                    >
                      →
                    </span>
                  </button>
                </Magnetic>
                {SITE.resumeUrl && (
                  <Magnetic>
                    <a href={SITE.resumeUrl} download className="btn btn-ghost btn-on-dark btn-lg">
                      Résumé<span aria-hidden="true" className="g-d">↓</span>
                    </a>
                  </Magnetic>
                )}
              </Reveal>
            </div>
          )}

          {/* 2. The keyword band */}
          <div className="mt-16 md:mt-24">
            <Band />
          </div>

          {/* 3. The hand of cards */}
          {facts.length > 0 && (
            <div className="mt-16 md:mt-28">
              <Label>Deal me in</Label>
              <Hand facts={facts} />
            </div>
          )}

          {/* 4. The business card / Lanyard */}
          <div className="mt-16 md:mt-28">
            <Label>Take my card</Label>
            <LanyardCard />
          </div>

          {/* 5. The short story */}
          {rest.length > 0 && (
            <div className="mt-16 md:mt-28">
              <Label>The short story</Label>
              <ul>
                {rest.map((p, i) => (
                  <Chapter key={i} text={p} index={i} />
                ))}
              </ul>
            </div>
          )}
        </div>
      </motion.div>
    </section>
  );
}