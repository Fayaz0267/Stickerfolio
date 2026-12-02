import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { TOOLS } from "../content/site";
import Reveal from "./Reveal";
import WordReveal from "./WordReveal";

/*
  What's new
  ----------
  - Chips near your cursor swell, straighten and lift, like a dock. They settle when you move away.
  - The chips rain in the first time the strip is on screen.
  - Click or tap a chip and it hops.
  - A huge outlined "Design it. Build it. Ship it." sits behind the strip and drifts as you scroll.

  The speed, pause and hover behaviour is the same as before. The effects use the individual
  `translate`, `rotate` and `scale` properties, so they stack on top of each chip's tilt.
*/

const TONES = [
  "bg-paper text-ink",
  "bg-signal text-ink",
  "bg-paper text-ink",
  "bg-cobalt text-paper",
  "bg-paper text-ink",
  "bg-ink text-paper",
];
const TILTS = [-3, 2, -1.5, 3, -2, 1.5];
const COPIES = 4; // one group width = track width / COPIES

const BACKDROP = "Design it. Build it. Ship it.";
const MAGNET_R = 240; // px around the cursor that chips react within
const MAGNET_SCALE = 0.28; // how much the nearest chip grows (0.28 = 28%)
const MAGNET_LIFT = 6; // px the nearest chip rises

// Fade the chips out at the screen edges. The band is 110% wide and shifted left by 5%,
// so about 4.5% of it sits off screen on each side.
const MASK =
  "linear-gradient(to right, transparent 4.5%, #000 14%, #000 86%, transparent 95.5%)";

const rowA = TOOLS.filter((_, i) => i % 2 === 0);
const rowB = TOOLS.filter((_, i) => i % 2 === 1);

// dir: -1 moves left, +1 moves right. seconds: time for one pass at base speed.
const ROWS = [
  { items: rowA, seconds: 55, dir: -1 },
  { items: rowB, seconds: 65, dir: 1 },
].filter((r) => r.items.length > 0);

type RowState = { pos: number; width: number; factor: number };
type Chip = { el: HTMLElement; tilt: number; cur: number };

function Group({
  items,
  hidden,
  row,
  onPop,
}: {
  items: string[];
  hidden?: boolean;
  row: number;
  onPop: (el: HTMLElement) => void;
}) {
  return (
    <ul
      aria-hidden={hidden || undefined}
      className={`flex shrink-0 gap-4 pr-4 ${hidden ? "marquee-dup" : ""}`}
    >
      {items.map((label, i) => (
        <li
          key={`${label}-${i}`}
          data-i={i}
          data-row={row}
          data-tilt={TILTS[i % TILTS.length]}
          onClick={(e) => onPop(e.currentTarget)}
          className={`chip block whitespace-nowrap rounded-full border-2 border-ink px-5 py-2 font-display text-xl font-bold shadow-[3px_3px_0_0_var(--color-ink)] md:px-7 md:py-3 md:text-3xl ${TONES[i % TONES.length]}`}
          style={{ "--tilt": `${TILTS[i % TILTS.length]}deg` } as CSSProperties}
        >
          {label}
        </li>
      ))}
    </ul>
  );
}

export default function ToolsMarquee() {
  const reduce = !!useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const inView = useInView(sectionRef, { margin: "200px 0px 200px 0px" });
  // A tighter check for the rain-in, so it plays when the strip is actually on screen.
  const bandSeen = useInView(bandRef, { once: true, amount: 0.3 });

  const tracks = useRef<Array<HTMLDivElement | null>>([]);
  const state = useRef<RowState[]>(ROWS.map(() => ({ pos: 0, width: 0, factor: 1 })));
  const hoverRef = useRef(false);
  const pausedRef = useRef(false);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const rained = useRef(false);
  const [paused, setPaused] = useState(false);

  // Smoothed scroll velocity in px/s (positive = scrolling down).
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const smooth = useSpring(velocity, { damping: 50, stiffness: 400 });

  // The backdrop words drift sideways as the section scrolls past.
  const { scrollYProgress: sectionProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const backdropX = useTransform(sectionProgress, [0, 1], ["6%", "-34%"]);

  const toggle = () => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
  };

  useEffect(() => {
    if (reduce || !inView) return;
    const nodes = tracks.current;

    const measure = () => {
      state.current.forEach((s, i) => {
        const el = nodes[i];
        if (el) s.width = el.scrollWidth / COPIES;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    nodes.forEach((n) => {
      if (n) ro.observe(n);
    });
    void document.fonts?.ready.then(measure);

    // Every chip, once, for the cursor effect.
    const chips: Chip[] = Array.from(
      sectionRef.current?.querySelectorAll<HTMLElement>(".chip") ?? [],
    ).map((el) => ({ el, tilt: Number(el.dataset.tilt ?? 0), cur: 0 }));

    let raf = 0;
    let last = performance.now();
    let scrollDir = 1;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const v = smooth.get();
      if (Math.abs(v) > 40) scrollDir = v > 0 ? 1 : -1;
      const boost = Math.min(Math.abs(v) / 350, 5);
      const stopped = pausedRef.current || hoverRef.current;
      const target = stopped ? 0 : scrollDir * (1 + boost);

      ROWS.forEach((row, i) => {
        const s = state.current[i];
        const el = nodes[i];
        if (!el || s.width === 0) return;

        // Ease toward the target speed, so reversing passes smoothly through zero.
        s.factor += (target - s.factor) * Math.min(1, dt * 5);
        s.pos += row.dir * (s.width / row.seconds) * s.factor * dt;
        s.pos = (((s.pos % s.width) + s.width) % s.width) - s.width;
        el.style.transform = `translate3d(${s.pos.toFixed(2)}px,0,0)`;
      });

      // Dock effect: read every chip's position first, then write, so it costs one layout per frame.
      const p = pointer.current;
      const rects = p ? chips.map((c) => c.el.getBoundingClientRect()) : null;
      chips.forEach((c, idx) => {
        let want = 0;
        if (p && rects) {
          const r = rects[idx];
          const d = Math.hypot(r.left + r.width / 2 - p.x, (r.top + r.height / 2 - p.y) * 1.4);
          const u = Math.max(0, 1 - d / MAGNET_R);
          want = u * u * (3 - 2 * u); // smoothstep
        }
        if (want === 0 && c.cur < 0.004) {
          if (c.cur !== 0) {
            c.cur = 0;
            c.el.style.scale = "";
            c.el.style.rotate = "";
            c.el.style.translate = "";
            c.el.style.zIndex = "";
          }
          return;
        }
        c.cur += (want - c.cur) * Math.min(1, dt * 14);
        c.el.style.scale = String(1 + MAGNET_SCALE * c.cur);
        // Cancels the chip's tilt as it grows, so the chip you're about to read stands up straight.
        c.el.style.rotate = `${(-c.tilt * c.cur).toFixed(2)}deg`;
        c.el.style.translate = `0 ${(-MAGNET_LIFT * c.cur).toFixed(2)}px`;
        c.el.style.zIndex = String(Math.round(c.cur * 10));
      });

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      chips.forEach((c) => {
        c.el.style.scale = "";
        c.el.style.rotate = "";
        c.el.style.translate = "";
        c.el.style.zIndex = "";
      });
    };
  }, [reduce, inView, smooth]);

  // The chips rain in the first time the strip is on screen.
  useEffect(() => {
    if (reduce || !bandSeen || rained.current) return;
    rained.current = true;
    sectionRef.current?.querySelectorAll<HTMLElement>(".chip").forEach((el) => {
      const i = Number(el.dataset.i ?? 0);
      const r = Number(el.dataset.row ?? 0);
      el.animate(
        [
          { translate: "0 -70px", scale: 0.6, opacity: 0 },
          { translate: "0 0", scale: 1, opacity: 1 },
        ],
        {
          duration: 700,
          delay: r * 140 + i * 40,
          easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
          fill: "backwards",
        },
      );
    });
  }, [reduce, bandSeen]);

  // Click or tap a chip: it hops. "add" stacks the hop on top of whatever the cursor effect is doing.
  const pop = (el: HTMLElement) => {
    if (reduce) return;
    el.animate(
      [
        { translate: "0 0", scale: 1 },
        { translate: "0 -28px", scale: 1.12, offset: 0.4 },
        { translate: "0 0", scale: 0.94, offset: 0.75 },
        { translate: "0 0", scale: 1 },
      ],
      { duration: 520, easing: "ease-out", composite: "add" },
    );
  };

  if (TOOLS.length === 0) return null;

  return (
    <section
      ref={sectionRef}
      aria-label="Tools"
      className="relative overflow-hidden py-16 md:py-24"
    >
      {/* Huge outlined words behind the strip, drifting as you scroll */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-0 z-0 w-max select-none whitespace-nowrap font-display font-extrabold leading-none tracking-tight md:bottom-10"
        style={{
          x: reduce ? undefined : backdropX,
          fontSize: "clamp(6rem, 16vw, 14rem)",
          color: "transparent",
          WebkitTextStrokeWidth: "2px",
          WebkitTextStrokeColor: "rgba(20,17,15,0.1)",
        }}
      >
        {BACKDROP}
      </motion.div>

      <div className="relative z-10 mb-10 flex flex-wrap items-end justify-between gap-4 px-6 md:px-10">
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-widest">
            {TOOLS.length} tools
          </p>
          <h2 className="mt-3 font-display text-[clamp(2.5rem,7vw,6rem)] font-extrabold leading-[0.95] tracking-tight">
            <WordReveal text="Tools I reach for" />
          </h2>
          <p className="mt-3 max-w-xl text-lg md:text-xl">
            The stack behind the projects below.
          </p>
        </Reveal>

        {!reduce && (
          <button
            type="button"
            onClick={toggle}
            aria-label={paused ? "Play the tools strip" : "Pause the tools strip"}
            className="btn"
          >
            {paused ? (
              <Play className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4" aria-hidden="true" />
            )}
            {paused ? "Play" : "Pause"}
          </button>
        )}
      </div>

      <Reveal className="relative z-10">
        <div
          ref={bandRef}
          data-cursor="pause"
          className="-ml-[5%] w-[110%] -rotate-1"
          style={{ maskImage: MASK, WebkitMaskImage: MASK }}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") hoverRef.current = true;
          }}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") pointer.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerLeave={() => {
            hoverRef.current = false;
            pointer.current = null;
          }}
          onPointerUp={(e) => {
            // Touch and pen: tap the strip to pause or resume.
            if (e.pointerType !== "mouse" && !reduce) toggle();
          }}
        >
          {ROWS.map((row, i) => (
            // Extra padding so chips that swell or lift near the cursor aren't clipped.
            <div key={i} className="marquee overflow-hidden py-5">
              <div
                ref={(el) => {
                  tracks.current[i] = el;
                }}
                className="marquee-track"
                style={{ animation: "none" }}
              >
                {Array.from({ length: COPIES }, (_, c) => (
                  <Group key={c} items={row.items} row={i} onPop={pop} hidden={c > 0} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}