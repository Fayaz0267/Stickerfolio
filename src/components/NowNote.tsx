import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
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
import { NOW, NOW_UPDATED } from "../content/site";
import type { NowItem } from "../content/site";
import { scrollToId } from "../lib/scrollTo";
import { useMedia } from "../lib/useMedia";
import Reveal from "./Reveal";
import Roll from "./Roll";
import WordReveal from "./WordReveal";

/*
  Your design, kept as it was: the dotted board, the typed command, the taped and pinned notes,
  the tints, the drag and the scroll depth. Four things are added on top:

  1. Notes cast a long shadow while they fall, and it tightens as they land, so they have weight.
  2. The terminal prints a second line ("→ 4 notes") as the notes start dropping.
  3. A note you drag swings from its pin, leaning with how fast you move it.
  4. The dots on the board light up orange around your cursor.
*/

const COMMAND = "$ cat now.txt";
const TILTS = [-2.5, 1.8, -1.2, 2.2];
const DEPTH = [0.7, 1.2, 1, 1.5];
const TINTS = [
  "color-mix(in srgb, var(--color-signal) 22%, var(--color-paper))",
  "color-mix(in srgb, var(--color-cobalt) 15%, var(--color-paper))",
  "var(--color-paper)",
];

// Shadow while the note is in the air, and once it has landed. Same colour as --color-ink.
const SHADOW_AIR = "14px 22px 0 0 rgb(20,17,15)";
const SHADOW_LANDED = "5px 5px 0 0 rgb(20,17,15)";

// Orange dots that sit exactly on top of the board's grey ones, revealed around the cursor.
const LIT_DOTS = "radial-gradient(rgba(255,90,31,0.95) 2px, transparent 2px)";

// Highest layer handed out so far, so a note you grab always comes to the front.
let noteZ = 10;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const noop = () => {};

/** Types a line one character at a time once `start` is true. */
function Typed({
  text,
  start,
  instant,
  onDone,
  speed = 55,
  caret = true,
}: {
  text: string;
  start: boolean;
  instant: boolean;
  onDone: () => void;
  speed?: number;
  caret?: boolean;
}) {
  const [n, setN] = useState(instant ? text.length : 0);
  const done = useRef(false);

  useEffect(() => {
    if (!start || instant) return;
    const id = window.setInterval(() => setN((v) => Math.min(v + 1, text.length)), speed);
    return () => window.clearInterval(id);
  }, [start, instant, text, speed]);

  useEffect(() => {
    if (!start || done.current) return;
    if (instant || n >= text.length) {
      done.current = true;
      onDone();
    }
  }, [start, instant, n, text.length, onDone]);

  return (
    <span aria-hidden="true">
      {text.slice(0, n)}
      {caret && <span className="motion-safe:animate-pulse">▍</span>}
    </span>
  );
}

type NoteProps = {
  item: NowItem;
  i: number;
  ready: boolean;
  reduce: boolean;
  canDrag: boolean;
  boardRef: RefObject<HTMLDivElement | null>;
  progress: MotionValue<number>;
  parallax: boolean;
};

function Note({ item, i, ready, reduce, canDrag, boardRef, progress, parallax }: NoteProps) {
  const [z, setZ] = useState(1);
  const tilt = TILTS[i % TILTS.length];
  const depth = DEPTH[i % DEPTH.length];
  const y = useTransform(progress, [0, 1], [26 * depth, -26 * depth]);
  const solid = Boolean(item.cta);
  const tape = i % 2 === 0;
  const delay = i * 0.2;
  const tags = item.tags ?? [];

  // A dragged note swings from its pin, leaning with the speed of your hand.
  const swing = useMotionValue(0);
  const swingSpring = useSpring(swing, { stiffness: 160, damping: 9 });

  return (
    <motion.li
      className={`relative ${i % 2 === 1 ? "md:mt-10" : ""}`}
      style={parallax ? { y, zIndex: z } : { zIndex: z }}
    >
      {/* Drag lives on the outer layer, the swing on the middle one, the entrance and hover on the note itself. */}
      <motion.div
        className="h-full"
        drag={canDrag}
        dragConstraints={boardRef}
        dragSnapToOrigin
        dragElastic={0.25}
        onDragStart={() => {
          noteZ += 1;
          setZ(noteZ);
        }}
        onDrag={(_, info) => swing.set(clamp(info.velocity.x / 60, -14, 14))}
        onDragEnd={() => swing.set(0)}
        whileDrag={{ scale: 1.06 }}
        transition={{ type: "spring", stiffness: 220, damping: 16 }}
      >
        <motion.div
          className="h-full"
          style={canDrag ? { rotate: swingSpring, transformOrigin: "50% 0%" } : undefined}
        >
          <motion.article
            data-cursor={canDrag ? "drag" : undefined}
            className={`relative flex h-full flex-col rounded-md border-2 border-ink p-6 pt-8 shadow-[5px_5px_0_0_var(--color-ink)] md:p-7 md:pt-9 ${
              canDrag ? "cursor-grab active:cursor-grabbing" : ""
            }`}
            style={{
              backgroundColor: solid ? "var(--color-signal)" : TINTS[i % TINTS.length],
            }}
            initial={
              reduce
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    y: -140,
                    scale: 1.15,
                    rotate: tilt + (i % 2 ? 14 : -14),
                    boxShadow: SHADOW_AIR,
                  }
            }
            animate={
              ready
                ? {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    rotate: reduce ? 0 : tilt,
                    ...(reduce ? {} : { boxShadow: SHADOW_LANDED }),
                    transition: reduce
                      ? { duration: 0.3 }
                      : { type: "spring", stiffness: 170, damping: 13, delay },
                  }
                : undefined
            }
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
            whileHover={canDrag ? { y: -8, rotate: 0, scale: 1.03 } : undefined}
          >
            {tape ? (
              <motion.span
                aria-hidden="true"
                className="absolute -top-3 left-1/2 block h-6 w-24 -translate-x-1/2 rotate-3 border-2 border-ink bg-paper/80"
                initial={reduce ? { opacity: 0 } : { scaleX: 0 }}
                animate={ready ? (reduce ? { opacity: 1 } : { scaleX: 1 }) : undefined}
                transition={{ duration: 0.35, delay: delay + 0.45 }}
              />
            ) : (
              <motion.span
                aria-hidden="true"
                className={`absolute -top-3 left-1/2 block h-5 w-5 -translate-x-1/2 rounded-full border-2 border-ink shadow-[2px_2px_0_0_var(--color-ink)] ${
                  solid ? "bg-ink" : "bg-signal"
                }`}
                initial={reduce ? { opacity: 0 } : { scale: 0 }}
                animate={ready ? { scale: 1, opacity: 1 } : undefined}
                transition={
                  reduce
                    ? { duration: 0.3 }
                    : { type: "spring", stiffness: 400, damping: 12, delay: delay + 0.5 }
                }
              />
            )}

            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${solid ? "bg-ink" : "bg-cobalt"}`}
              />
              <span className={solid ? "text-ink" : "text-cobalt"}>{item.label}</span>
            </div>

            <p className="mt-3 text-base leading-snug md:text-lg">{item.text}</p>

            {(tags.length > 0 || item.cta) && (
              <div className="mt-auto pt-6">
                {tags.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {tags.map((t, k) => (
                      <motion.li
                        key={t}
                        className="rounded-full border-2 border-ink bg-paper px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider"
                        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0 }}
                        animate={ready ? { opacity: 1, scale: 1 } : undefined}
                        transition={
                          reduce
                            ? { duration: 0.3 }
                            : {
                                type: "spring",
                                stiffness: 300,
                                damping: 14,
                                delay: delay + 0.6 + k * 0.07,
                              }
                        }
                      >
                        {t}
                      </motion.li>
                    ))}
                  </ul>
                )}

                {item.cta && (
                  <button
                    type="button"
                    onClick={() => scrollToId("contact")}
                    className="btn btn-sm"
                  >
                    <Roll>Say hello</Roll>
                    <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>
            )}
          </motion.article>
        </motion.div>
      </motion.div>
    </motion.li>
  );
}

export default function NowNote() {
  const reduce = !!useReducedMotion();
  const fine = useMedia("(hover: hover) and (pointer: fine) and (min-width: 768px)");
  const wide = useMedia("(min-width: 768px)");
  const canDrag = fine && !reduce;
  const parallax = wide && !reduce;

  const sectionRef = useRef<HTMLElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const inView = useInView(boardRef, { once: true, margin: "0px 0px -15% 0px" });
  const [printed, setPrinted] = useState(false);
  const finish = useCallback(() => setPrinted(true), []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  // The orange dots follow the cursor across the board.
  const bx = useMotionValue(-999);
  const by = useMotionValue(-999);
  const [lit, setLit] = useState(false);
  const lightMask = useMotionTemplate`radial-gradient(170px circle at ${bx}px ${by}px, #000 0%, transparent 100%)`;

  if (NOW.length === 0) return null;
  const ready = inView && printed;

  return (
    <section
      ref={sectionRef}
      id="now"
      aria-label="Now"
      className="px-6 py-16 md:px-10 md:py-28"
    >
      <Reveal className="mb-10 md:mb-14">
        <p className="flex items-center gap-3 font-mono text-xs uppercase tracking-widest">
          <span className="relative flex h-3 w-3" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-signal opacity-75 motion-safe:animate-ping" />
            <span className="relative inline-flex h-3 w-3 rounded-full border border-ink bg-signal" />
          </span>
          Now
        </p>
        <h2 className="mt-4 font-display text-[clamp(2.75rem,8vw,7rem)] font-extrabold leading-[0.92] tracking-tight">
          <WordReveal text="What I’m up to" />
        </h2>
        <p className="mt-4 max-w-xl text-lg md:text-xl">
          A look at what has my attention right now.
        </p>
      </Reveal>

      <div
        ref={boardRef}
        className="relative rounded-3xl border-2 border-ink bg-paper p-5 shadow-[6px_6px_0_0_var(--color-ink)] md:p-8"
        style={{
          backgroundImage: "radial-gradient(rgba(20,17,15,0.16) 1.5px, transparent 1.5px)",
          backgroundSize: "22px 22px",
        }}
        onPointerMove={(e) => {
          if (!canDrag) return;
          const r = e.currentTarget.getBoundingClientRect();
          // Measured from the inside of the border, where the dots start.
          bx.set(e.clientX - r.left - 2);
          by.set(e.clientY - r.top - 2);
          setLit(true);
        }}
        onPointerLeave={() => setLit(false)}
      >
        {canDrag && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[22px]"
            style={{
              backgroundImage: LIT_DOTS,
              backgroundSize: "22px 22px",
              maskImage: lightMask,
              WebkitMaskImage: lightMask,
            }}
            animate={{ opacity: lit ? 1 : 0 }}
            transition={{ duration: 0.3 }}
          />
        )}

        <div className="relative mb-8 flex flex-wrap items-center justify-between gap-3 font-mono text-xs uppercase tracking-widest">
          <span className="sr-only">Current activity, updated {NOW_UPDATED}</span>
          <div>
            <Typed
              text={COMMAND}
              start={inView}
              instant={reduce}
              onDone={finish}
              caret={!printed}
            />
            {printed && (
              <div className="mt-1 opacity-60">
                <Typed
                  text={`→ ${NOW.length} notes`}
                  start
                  instant={reduce}
                  onDone={noop}
                  speed={35}
                />
              </div>
            )}
          </div>

          {NOW_UPDATED && (
            <motion.span
              aria-hidden="true"
              className="rounded-full border-2 border-ink bg-signal px-3 py-1"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0, rotate: -12 }}
              animate={
                printed
                  ? { opacity: 1, scale: 1, rotate: reduce ? 0 : -2 }
                  : undefined
              }
              transition={
                reduce
                  ? { duration: 0.3 }
                  : { type: "spring", stiffness: 300, damping: 14 }
              }
            >
              Updated {NOW_UPDATED}
            </motion.span>
          )}
        </div>

        <ul aria-label="Current activity" className="grid gap-8 md:grid-cols-2 md:gap-x-10">
          {NOW.map((item, i) => (
            <Note
              key={item.label}
              item={item}
              i={i}
              ready={ready}
              reduce={reduce}
              canDrag={canDrag}
              boardRef={boardRef}
              progress={scrollYProgress}
              parallax={parallax}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}