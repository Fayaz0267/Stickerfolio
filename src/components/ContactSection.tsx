import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Power } from "lucide-react";
import ContactForm from "./ContactForm";
import Reveal from "./Reveal";
import TvGame from "./TvGame";
import WordReveal from "./WordReveal";
import ChannelScreen from "./contact/ChannelScreen";
import { CHANNELS } from "./contact/channels";
import Dial from "./contact/Dial";
import Ticker from "./contact/Ticker";
import TimeChip from "./contact/TimeChip";
import { Books, Mug, Plant } from "./desk/Objects";

const pad = (n: number) => String(n).padStart(2, "0");

const NOISE_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>";
const NOISE = `url("data:image/svg+xml;utf8,${encodeURIComponent(NOISE_SVG)}")`;
const SCANLINES =
  "repeating-linear-gradient(0deg, rgba(244,239,230,0.07) 0 1px, transparent 1px 4px)";

/** A desk object that drops in, and wobbles when you click it. */
function Wobble({
  label,
  className,
  children,
  seen,
  delay,
  reduce,
}: {
  label: string;
  className: string;
  children: ReactNode;
  seen: boolean;
  delay: number;
  reduce: boolean;
}) {
  const [tick, setTick] = useState(0);

  return (
    <motion.div
      className={`absolute ${className}`}
      initial={reduce ? { opacity: 0 } : { y: -70, opacity: 0 }}
      animate={seen ? { y: 0, opacity: 1 } : undefined}
      transition={
        reduce
          ? { duration: 0.3 }
          : { type: "spring", stiffness: 200, damping: 11, delay }
      }
    >
      <button
        type="button"
        aria-label={label}
        onClick={() => setTick((t) => t + 1)}
        className="block w-full"
      >
        <motion.span
          key={tick}
          className="block"
          style={{ transformOrigin: "50% 100%" }}
          animate={tick > 0 && !reduce ? { rotate: [0, -8, 6, -3, 0] } : undefined}
          transition={{ duration: 0.7, ease: "easeInOut" }}
        >
          {children}
        </motion.span>
      </button>
    </motion.div>
  );
}

export default function ContactSection() {
  const reduce = !!useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const seen = useInView(sceneRef, { once: true, margin: "0px 0px -30% 0px" });
  const chRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [power, setPower] = useState(false);
  const [active, setActive] = useState(0);
  const [tick, setTick] = useState(0);

  // The TV switches itself on after the scene has finished building.
  useEffect(() => {
    if (!seen) return;
    const t = window.setTimeout(() => setPower(true), reduce ? 0 : 1100);
    return () => window.clearTimeout(t);
  }, [seen, reduce]);

  const count = CHANNELS.length;
  if (count === 0) return null;

  const channel = CHANNELS[active];
  const spring = reduce
    ? ({ duration: 0.2 } as const)
    : ({ type: "spring", stiffness: 160, damping: 20 } as const);

  const select = (i: number) => {
    if (i !== active || !power) setTick((t) => t + 1);
    setActive(i);
    setPower(true);
  };

  const togglePower = () => {
    if (!power) setTick((t) => t + 1);
    setPower((p) => !p);
  };

  // Arrow keys move between channel buttons and tune the TV.
  const onChannelKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const forward = e.key === "ArrowDown" || e.key === "ArrowRight";
    const back = e.key === "ArrowUp" || e.key === "ArrowLeft";
    if (!forward && !back) return;
    e.preventDefault();
    const focused = chRefs.current.findIndex((b) => b === document.activeElement);
    const base = focused >= 0 ? focused : active;
    const next = (base + (forward ? 1 : -1) + count) % count;
    select(next);
    chRefs.current[next]?.focus();
  };

  return (
    <section id="contact" className="px-6 py-20 md:px-10 md:py-32">
      <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-8 md:mb-20">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest">Contact</p>
          <h2 className="mt-4 font-display text-[clamp(3rem,10vw,9rem)] font-extrabold leading-[0.9] tracking-tight">
            <WordReveal text="Say hello" />
          </h2>
          <p className="mt-4 max-w-xl text-lg md:text-xl">
            Pick a channel on the TV. Internships, freelance projects or just a
            good idea: I reply to all of it.
          </p>
        </div>
        <TimeChip />
      </Reveal>

      <div
        ref={sceneRef}
        className="relative overflow-hidden rounded-[2rem] border-2 border-ink bg-signal px-4 pb-11 pt-24 shadow-[6px_6px_0_0_var(--color-ink)] md:px-10 md:pt-28"
        style={{ backgroundColor: "var(--color-signal)" }}
      >
        {/* Glow behind the TV, on when it is on */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[48%] z-[1] h-[36rem] w-[36rem] max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(244,239,230,0.55) 0%, rgba(244,239,230,0) 62%)",
          }}
          initial={false}
          animate={{ opacity: power ? 1 : 0 }}
          transition={{ duration: 0.8 }}
        />

        {/* The room dims when the TV is off */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] bg-ink"
          initial={false}
          animate={{ opacity: power ? 0 : 0.28 }}
          transition={{ duration: 0.8 }}
        />

        {/* Desk objects: wide screens only. */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-8 left-8 hidden w-32 xl:block"
          initial={reduce ? { opacity: 0 } : { y: -70, opacity: 0 }}
          animate={seen ? { y: 0, opacity: 1 } : undefined}
          transition={
            reduce
              ? { duration: 0.3 }
              : { type: "spring", stiffness: 200, damping: 11, delay: 0.2 }
          }
        >
          <Books className="block h-auto w-full" />
        </motion.div>
        <Wobble
          label="Shake the mug"
          className="bottom-[5.8rem] left-[4.5rem] hidden w-16 xl:block"
          seen={seen}
          delay={0.45}
          reduce={reduce}
        >
          <Mug className="block h-auto w-full" />
        </Wobble>
        <Wobble
          label="Shake the plant"
          className="bottom-8 right-10 hidden w-24 xl:block"
          seen={seen}
          delay={0.3}
          reduce={reduce}
        >
          <Plant className="block h-auto w-full" />
        </Wobble>

        {/* The TV */}
        <motion.div
          className="relative z-10 mx-auto w-full max-w-3xl"
          initial={reduce ? { opacity: 0 } : { y: 80, scale: 0.9, opacity: 0 }}
          animate={seen ? { y: 0, scale: 1, opacity: 1 } : undefined}
          transition={
            reduce
              ? { duration: 0.3 }
              : { type: "spring", stiffness: 130, damping: 15, delay: 0.35 }
          }
        >
          <motion.div
            aria-hidden="true"
            className="absolute -top-[4.2rem] left-1/2 h-[4.4rem] w-40 -translate-x-1/2"
            style={{ transformOrigin: "50% 100%" }}
            initial={reduce ? { opacity: 0 } : { scaleY: 0 }}
            animate={seen ? (reduce ? { opacity: 1 } : { scaleY: 1 }) : undefined}
            transition={
              reduce
                ? { duration: 0.3 }
                : { type: "spring", stiffness: 180, damping: 9, delay: 0.95 }
            }
          >
            <motion.svg
              key={`antenna-${tick}`}
              viewBox="0 0 160 70"
              focusable="false"
              className="h-full w-full"
              style={{ transformOrigin: "50% 100%" }}
              animate={tick > 0 && !reduce ? { rotate: [0, -5, 4, -2, 0] } : undefined}
              transition={{ duration: 0.6, ease: "easeInOut" }}
            >
              <g stroke="var(--color-ink)" strokeWidth="4" strokeLinecap="round" fill="none">
                <path d="M80 68 L30 10" />
                <path d="M80 68 L130 14" />
              </g>
              <circle cx="30" cy="10" r="5" fill="var(--color-ink)" />
              <circle cx="130" cy="14" r="5" fill="var(--color-ink)" />
              <path d="M58 70 a22 14 0 0 1 44 0 z" fill="var(--color-ink)" />
            </motion.svg>
          </motion.div>

          <div
            ref={sceneRef}
            className="relative flex w-full flex-col gap-4 rounded-[2.5rem] border-2 border-ink bg-paper p-4 shadow-[8px_8px_0_0_var(--color-ink)] md:flex-row md:p-6"
          >
            {/* Screen */}
            <div className="relative min-h-[34rem] min-w-0 overflow-hidden rounded-[1.5rem] border-2 border-ink bg-ink text-paper md:min-h-[31rem] md:flex-1">
              <motion.div
                className="absolute inset-0"
                aria-hidden={!power}
                animate={power ? { scaleY: 1, opacity: 1 } : { scaleY: 0.02, opacity: 0 }}
                transition={spring}
              >
                <div aria-live="polite" className="flex h-full flex-col">
                  <motion.div
                    key={channel.id}
                    className="flex min-h-0 flex-1 flex-col gap-4 p-5 pb-3 md:p-8 md:pb-4"
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      reduce
                        ? { duration: 0.2 }
                        : { type: "spring", stiffness: 200, damping: 22 }
                    }
                  >
                    <div className="flex items-center justify-between font-mono text-xs uppercase tracking-widest">
                      <span className="text-signal">CH {pad(active + 1)}</span>
                      <span>{channel.label}</span>
                    </div>

                    {channel.kind === "form" ? (
                      <ContactForm />
                    ) : channel.kind === "game" ? (
                      <TvGame />
                    ) : (
                      <ChannelScreen channel={channel} reduce={reduce} />
                    )}
                  </motion.div>

                  <Ticker />
                </div>
              </motion.div>

              {/* CRT dot / line when switched off */}
              <motion.span
                aria-hidden="true"
                className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-paper"
                animate={power ? { opacity: 0, scaleX: 1 } : { opacity: 0.8, scaleX: 0.04 }}
                transition={spring}
              />

              {/* Scanlines */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ backgroundImage: SCANLINES }}
              />

              {/* Static burst when tuning */}
              {tick > 0 && !reduce && (
                <motion.div
                  key={`static-${tick}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundImage: NOISE }}
                  initial={{ opacity: 0.9 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                />
              )}
            </div>

            {/* Controls */}
            <div className="flex shrink-0 flex-col gap-4 md:w-48">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={togglePower}
                  aria-pressed={power}
                  aria-label="TV power"
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-ink transition-transform duration-300 hover:-translate-y-0.5 ${
                    power ? "bg-signal" : "bg-paper"
                  }`}
                >
                  <Power className="h-5 w-5" aria-hidden="true" />
                </button>
                <Dial
                  count={count}
                  active={active}
                  onNext={() => select((active + 1) % count)}
                />
              </div>

              <div
                role="group"
                aria-label="Channels"
                onKeyDown={onChannelKey}
                className="grid grid-cols-2 gap-2 md:grid-cols-1"
              >
                {CHANNELS.map((c, i) => {
                  const on = power && i === active;
                  return (
                    <button
                      key={c.id}
                      ref={(el) => {
                        chRefs.current[i] = el;
                      }}
                      type="button"
                      aria-pressed={on}
                      onClick={() => select(i)}
                      className={`rounded-full border-2 border-ink px-3 py-2 text-left font-mono text-[11px] uppercase tracking-widest transition-transform duration-300 active:translate-y-px ${
                        on ? "bg-signal" : "bg-paper hover:-translate-y-0.5"
                      }`}
                    >
                      <span className="opacity-60">{pad(i + 1)}</span> {c.label}
                    </button>
                  );
                })}
              </div>

              <p
                aria-hidden="true"
                className="hidden font-mono text-[10px] uppercase tracking-widest opacity-60 md:block"
              >
                Tip: ↑ ↓ switch channel
              </p>
            </div>

            {/* Feet */}
            <span
              aria-hidden="true"
              className="absolute -bottom-3 left-[18%] h-3 w-10 rounded-b-md bg-ink"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-3 right-[18%] h-3 w-10 rounded-b-md bg-ink"
            />
          </div>
        </motion.div>

        {/* Desk surface */}
        <motion.div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-8 origin-left rounded-b-[1.9rem] bg-ink"
          initial={reduce ? { opacity: 0 } : { scaleX: 0 }}
          animate={seen ? (reduce ? { opacity: 1 } : { scaleX: 1 }) : undefined}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </div>
    </section>
  );
}