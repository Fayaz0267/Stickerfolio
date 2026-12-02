import { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { useMedia } from "../lib/useMedia";

type Mode = "default" | "link" | "label" | "text" | "hide";
type Chip = { angle: number; dist: number; spin: number };
type Burst = { id: number; x: number; y: number; chips: Chip[] };

const INTERACTIVE =
  "a, button:not(:disabled), [role='button']:not([aria-disabled='true']), [role='option'], summary, " +
  "label[for], input[type='checkbox'], input[type='radio'], input[type='range'], " +
  "input[type='submit'], input[type='button']";

const TEXT_FIELDS =
  "textarea, select, [contenteditable=''], [contenteditable='true'], " +
  "input:not([type='checkbox']):not([type='radio']):not([type='range']):not([type='submit']):not([type='button']):not([type='file'])";

const spring = { type: "spring", stiffness: 320, damping: 20 } as const;

// Arrow with its tip at (1, 1).
const ARROW = "M1 1 L1 23 L7 17.5 L11 27 L16 25 L12 16 L20 16 Z";

const CHIPS = 7;

function makeBurst(id: number, x: number, y: number): Burst {
  const chips = Array.from({ length: CHIPS }, (_, i) => ({
    angle: (i / CHIPS) * Math.PI * 2 + (Math.random() - 0.5) * 0.7,
    dist: 30 + Math.random() * 26,
    spin: (Math.random() - 0.5) * 360,
  }));
  return { id, x, y, chips };
}

// A small icon that tells you what a link will do.
function glyphFor(el: Element): string {
  const a = el.closest("a");
  if (!a) return "";
  if (a.hasAttribute("download")) return "↓";
  const href = a.getAttribute("href") ?? "";
  if (href.startsWith("mailto:")) return "@";
  if (a.getAttribute("target") === "_blank") return "↗";
  return "";
}

export default function Cursor() {
  const reduce = useReducedMotion();
  const finePointer = useMedia("(hover: hover) and (pointer: fine)");
  const enabled = finePointer && !reduce;

  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  // Slight lag so the arrow feels like it has weight.
  const sx = useSpring(x, { stiffness: 650, damping: 42, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 650, damping: 42, mass: 0.4 });

  // Tilt with horizontal speed, like a sticker being dragged.
  const vx = useVelocity(sx);
  const tiltRaw = useTransform(vx, (v) => Math.max(-24, Math.min(24, v / 60)));
  const tilt = useSpring(tiltRaw, { stiffness: 220, damping: 14 });

  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<Mode>("default");
  const [label, setLabel] = useState("");
  const [glyph, setGlyph] = useState("");
  const [pressed, setPressed] = useState(false);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const seen = useRef(false);
  const burstId = useRef(0);

  // Hide the native cursor only while this component is active.
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.classList.add("has-cursor");
    return () => root.classList.remove("has-cursor");
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    let raf = 0;
    let target: EventTarget | null = null;

    const resolve = (t: EventTarget | null) => {
      const el = t instanceof Element ? t : null;
      const tagged = el?.closest<HTMLElement>("[data-cursor]");

      if (tagged?.dataset.cursor === "hide") {
        setMode("hide");
      } else if (el?.closest(TEXT_FIELDS)) {
        setMode("text");
      } else if (tagged?.dataset.cursor) {
        setLabel(tagged.dataset.cursor);
        setMode("label");
      } else if (el && el.closest(INTERACTIVE)) {
        setGlyph(glyphFor(el));
        setMode("link");
      } else {
        setMode("default");
      }
    };

    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        resolve(target);
      });
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      x.set(e.clientX);
      y.set(e.clientY);
      if (!seen.current) {
        sx.jump(e.clientX);
        sy.jump(e.clientY);
        seen.current = true;
      }
      setVisible(true);
      target = e.target;
      schedule();
    };

    // Content moves under a still pointer while scrolling, so re-check.
    const onScroll = () => {
      if (!seen.current) return;
      target = document.elementFromPoint(x.get(), y.get());
      schedule();
    };

    const onDown = (e: PointerEvent) => {
      setPressed(true);
      if (e.pointerType === "touch" || e.button !== 0) return;
      const id = burstId.current++;
      setBursts((list) => [...list.slice(-3), makeBurst(id, e.clientX, e.clientY)]);
    };
    const onUp = () => setPressed(false);
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) setVisible(false);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", onUp);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("mouseout", onOut);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onUp);
      window.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("mouseout", onOut);
    };
  }, [enabled, x, y, sx, sy]);

  if (!enabled) return null;

  const hidden = !visible || mode === "text" || mode === "hide";
  const isLink = mode === "link";
  const isLabel = mode === "label";
  const showTag = isLink || isLabel;
  const tagText = isLabel ? label : glyph || "→";

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1000]"
      animate={{ opacity: hidden ? 0 : 1 }}
      transition={{ duration: 0.12 }}
    >
      {/* Click confetti */}
      {bursts.map((b) => (
        <span key={b.id} className="absolute left-0 top-0" style={{ transform: `translate(${b.x}px, ${b.y}px)` }}>
          {b.chips.map((c, i) => (
            <motion.span
              key={i}
              className={`absolute -ml-1 -mt-1 block h-2 w-2 border border-ink ${
                i % 2 ? "bg-ink" : "bg-signal"
              }`}
              initial={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }}
              animate={{
                x: Math.cos(c.angle) * c.dist,
                y: Math.sin(c.angle) * c.dist,
                scale: 0.2,
                opacity: 0,
                rotate: c.spin,
              }}
              transition={{ duration: 0.55, ease: "easeOut" }}
              onAnimationComplete={
                i === 0 ? () => setBursts((list) => list.filter((i2) => i2.id !== b.id)) : undefined
              }
            />
          ))}
        </span>
      ))}

      {/* Arrow + tag */}
      <motion.div className="absolute left-0 top-0 h-0 w-0" style={{ x: sx, y: sy }}>
        <motion.div className="absolute left-0 top-0" style={{ rotate: tilt, transformOrigin: "0px 0px" }}>
          <motion.div
            style={{ transformOrigin: "0px 0px" }}
            animate={{
              scale: pressed ? 0.82 : isLink ? 1.12 : 1,
              rotate: isLink ? -10 : 0,
            }}
            transition={spring}
          >
            <svg
              width="24"
              height="30"
              viewBox="0 0 24 30"
              className="absolute overflow-visible"
              style={{ left: -1, top: -1 }}
            >
              <path d={ARROW} transform="translate(2.5 2.5)" fill="var(--color-ink)" />
              <path
                d={ARROW}
                fill="var(--color-signal)"
                stroke="var(--color-ink)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
        </motion.div>

        <motion.span
          className={`absolute whitespace-nowrap rounded-full border-2 border-ink px-2.5 py-1 font-mono text-[10px] font-bold uppercase leading-none tracking-widest ${
            isLabel
              ? "bg-ink text-paper shadow-[3px_3px_0_var(--color-signal)]"
              : "bg-signal text-ink shadow-[3px_3px_0_var(--color-ink)]"
          }`}
          style={{ left: 18, top: 20, transformOrigin: "0px 0px" }}
          animate={{ scale: showTag ? 1 : 0, opacity: showTag ? 1 : 0 }}
          transition={spring}
        >
          {tagText}
        </motion.span>
      </motion.div>
    </motion.div>
  );
}