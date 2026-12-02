import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import {
  animate,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import { useIntroReady } from "../lib/intro";

export type PieceKind = "star";

const INK = "var(--color-ink)";
const PAPER = "var(--color-paper)";
const SIGNAL = "var(--color-signal)";

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease: [number, number, number, number] = [0.22, 1, 0.36, 1];

// A ten-point starburst, as points in a 0 to 100 box.
const STAR_PTS: Array<[number, number]> = Array.from({ length: 20 }, (_, i) => {
  const r = i % 2 === 0 ? 50 : 37;
  const a = (Math.PI * i) / 10 - Math.PI / 2;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
});
const STAR_CLIP = `polygon(${STAR_PTS.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})`;
const STAR_SVG = STAR_PTS.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

const SHEEN =
  "linear-gradient(135deg, rgba(255,255,255,0.38), rgba(255,255,255,0) 46%, rgba(20,17,15,0.2))";

const plane = { position: "absolute" as const, inset: 0 };

/** One slice of the thick ink edge. It rises into place as the build progresses. */
function Rim({ build, z }: { build: MotionValue<number>; z: number }) {
  const zz = useTransform(build, [0, 1], [0, z]);
  const o = useTransform(build, [0.45, 0.9], [0, 1]);
  return (
    <motion.div
      style={{ ...plane, clipPath: STAR_CLIP, background: INK, z: zz, scale: 1.06, opacity: o }}
    />
  );
}

/** The coloured front or back face. */
function Face({ build, half, back }: { build: MotionValue<number>; half: number; back?: boolean }) {
  const zz = useTransform(build, [0, 1], [0, back ? -half - 0.6 : half + 0.6]);
  const o = useTransform(build, [0.25, 0.7], [0, 1]);
  return (
    <motion.div
      style={{
        ...plane,
        clipPath: STAR_CLIP,
        background: back ? `color-mix(in srgb, ${SIGNAL} 72%, ${INK})` : SIGNAL,
        z: zz,
        opacity: o,
      }}
    >
      {!back && <div style={{ ...plane, background: SHEEN }} />}
    </motion.div>
  );
}

function Disc({ build, half }: { build: MotionValue<number>; half: number }) {
  const zz = useTransform(build, [0, 1], [0, half + 1.4]);
  const o = useTransform(build, [0.4, 0.8], [0, 1]);
  return (
    <motion.div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        width: "26%",
        height: "26%",
        marginLeft: "-13%",
        marginTop: "-13%",
        borderRadius: "50%",
        background: PAPER,
        border: `2px solid ${INK}`,
        z: zz,
        opacity: o,
      }}
    />
  );
}

/** The dashed construction drawing behind the star, with DESIGN / BUILD labels. */
function Blueprint({ build }: { build: MotionValue<number> }) {
    const outline = useTransform(build, [0, 0.6, 1], [1, 0.4, 0]);
  const designLabel = useTransform(build, [0, 0.35], [1, 0]);
    const buildLabel = useTransform(build, [0.5, 0.75, 1], [0, 1, 0]);
  const label =
    "pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[9px] uppercase tracking-widest";

  return (
    <>
      <motion.svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 100 100"
        style={{ position: "absolute", inset: 0, overflow: "visible", opacity: outline, scale: 1.16 }}
      >
        <polygon
          points={STAR_SVG}
          fill="none"
          stroke={INK}
          strokeWidth="0.7"
          strokeDasharray="2.4 1.8"
        />
        <circle
          cx="50"
          cy="50"
          r="13"
          fill="none"
          stroke={INK}
          strokeWidth="0.6"
          strokeDasharray="1.6 1.6"
        />
        <path
          d="M50 -6 V106 M-6 50 H106"
          stroke={INK}
          strokeWidth="0.4"
          strokeDasharray="1 2"
          fill="none"
        />
      </motion.svg>
      <motion.span className={label} style={{ bottom: -22, opacity: designLabel }}>
        design
      </motion.span>
      <motion.span className={label} style={{ bottom: -22, opacity: buildLabel }}>
        build
      </motion.span>
    </>
  );
}

type Pose = {
  ry: number;
  rx: number;
  vy: number;
  drag: boolean;
  lx: number;
  ly: number;
  lt: number;
  moved: number;
};

export default function Solid3D({ size }: { kind?: PieceKind; size: number }) {
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { margin: "100px" });

  // Wait until the intro and the hero entrance have finished.
  const ready = useIntroReady();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setArmed(true), 1800);
    return () => window.clearTimeout(id);
  }, [ready]);

  // 0 = blueprint, 1 = fully built.
  const build = useMotionValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) {
      build.set(1);
      return;
    }
    if (!armed) return;
    const controls = animate(build, 1, { duration: 1.8, ease });
    return () => controls.stop();
  }, [armed, reduce, build]);

  const pose = useRef<Pose>({ ry: 0, rx: 0, vy: 0, drag: false, lx: 0, ly: 0, lt: 0, moved: 0 });
  const woke = useRef(false);
  const rotY = useMotionValue(0);
  const rotX = useMotionValue(0);

  useAnimationFrame((time, deltaMs) => {
    if (!armed || !visible || reduce) return;
    // Hold still while it is being built, then give it one flip.
    if (build.get() < 0.98) return;
    const p = pose.current;
    if (!woke.current) {
      woke.current = true;
      p.vy = 6;
    }

    const dt = Math.min(deltaMs / 1000, 0.05);
    if (!p.drag) {
      p.ry += p.vy * dt;
      p.vy *= Math.exp(-dt * 1.6);
      if (Math.abs(p.vy) < 0.6) {
        p.ry += (Math.round(p.ry / TAU) * TAU - p.ry) * (1 - Math.exp(-dt * 3));
      }
      p.rx += (0 - p.rx) * (1 - Math.exp(-dt * 3));
    }

    const t = time / 1000;
    rotY.set(((p.ry + Math.sin(t * 0.8) * 0.2) * 180) / Math.PI);
    rotX.set(((p.rx + Math.cos(t * 0.6) * 0.07) * 180) / Math.PI);
  });

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (reduce || build.get() < 0.98) return;
    const p = pose.current;
    p.drag = true;
    p.lx = e.clientX;
    p.ly = e.clientY;
    p.lt = e.timeStamp;
    p.moved = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = pose.current;
    if (!p.drag) return;
    const dx = e.clientX - p.lx;
    const dy = e.clientY - p.ly;
    const dt = Math.max((e.timeStamp - p.lt) / 1000, 0.008);
    p.ry += dx * 0.012;
    p.rx = clamp(p.rx + dy * 0.008, -0.9, 0.9);
    p.vy = clamp((dx * 0.012) / dt, -16, 16);
    p.moved += Math.abs(dx) + Math.abs(dy);
    p.lx = e.clientX;
    p.ly = e.clientY;
    p.lt = e.timeStamp;
  };

  const onUp = () => {
    const p = pose.current;
    if (!p.drag) return;
    p.drag = false;
    if (p.moved < 5) p.vy = 9; // a tap gives it a spin
  };

  const depth = Math.round(size * 0.15);
  const half = depth / 2;
  const layers = 5;
  const zAt = (i: number) => -half + (depth * i) / (layers - 1);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-cursor="spin"
      className="relative cursor-grab select-none active:cursor-grabbing"
      style={{
        width: size,
        height: size,
        perspective: size * 5,
        touchAction: reduce ? "auto" : "pan-y",
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <Blueprint build={build} />

      <motion.div
        style={{
          width: size,
          height: size,
          transformStyle: "preserve-3d",
          rotateX: rotX,
          rotateY: rotY,
          willChange: "transform",
        }}
      >
        {Array.from({ length: layers }, (_, i) => (
          <Rim key={i} build={build} z={zAt(i)} />
        ))}
        <Face build={build} half={half} back />
        <Face build={build} half={half} />
        <Disc build={build} half={half} />
      </motion.div>
    </div>
  );
}