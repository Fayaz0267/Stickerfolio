import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import ImageSlot from "./ImageSlot";
import { useMedia } from "../lib/useMedia";

/*
  Your laptop, kept as it was. Added:

  - `snappy`: a faster, slightly bouncy lid, for when it closes and reopens between projects.
  - The screen powers on as the lid opens, and light spills onto the keyboard.
  - A slow float up and down, so it never sits perfectly still.
*/

type Img = { src: string; alt: string };

type Props = {
  title: string;
  accent: string;
  /** Printed on the closed lid. */
  url: string;
  cover: Img;
  /** Present only when the project has a screenshot to swap to. */
  shot: Img | null;
  /** 0 = lid closed, 1 = fully open. */
  open: MotionValue<number>;
  /** Faster lid, for quick open and close cycles. */
  snappy?: boolean;
};

// The laptop is built at a fixed size in px, then scaled to fit its column.
const W = 560; // lid and base width
const H = 350; // lid height
const D = 230; // base depth
const T = 14; // base thickness
const BOX_W = 600;
const BOX_H = 450;
const HINGE_Y = 362;
const LEFT = 20;

const hidden: CSSProperties = {
  backfaceVisibility: "hidden",
  WebkitBackfaceVisibility: "hidden",
};

const deck = "color-mix(in srgb, var(--color-ink) 9%, var(--color-paper))";
const edge = "color-mix(in srgb, var(--color-ink) 22%, var(--color-paper))";

function useFit() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setScale(Math.min(1, el.clientWidth / BOX_W));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { ref, scale };
}

export default function ProjectLaptop({ title, accent, url, cover, shot, open, snappy }: Props) {
  const reduce = !!useReducedMotion();
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const tiltOn = fine && !reduce;
  const { ref, scale } = useFit();

  const [flipped, setFlipped] = useState(false);
  const lastPointer = useRef<string>("keyboard");

  // The lid opens with a little overshoot.
  const smoothOpen = useSpring(
    open,
    reduce
      ? { stiffness: 1000, damping: 100 }
      : snappy
        ? { stiffness: 200, damping: 17, mass: 0.7 }
        : { stiffness: 80, damping: 16, mass: 0.8 },
  );
  const lid = useTransform(smoothOpen, [0, 1], [-90, 12]);

  // The screen is dark while the lid is nearly shut and lights up as it opens.
  const screenDark = useTransform(smoothOpen, [0.2, 0.7], [1, 0]);
  // Light from the screen falls on the keyboard.
  const deckLight = useTransform(smoothOpen, [0.3, 1], [0, 0.55]);

  // Tilt toward the cursor.
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotY = useSpring(useTransform(px, [0, 1], [-14, 8]), { stiffness: 140, damping: 16 });
  const rotX = useSpring(useTransform(py, [0, 1], [-19, -9]), { stiffness: 140, damping: 16 });

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!tiltOn || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };

  const transition = reduce
    ? ({ duration: 0.2 } as const)
    : ({ type: "spring", stiffness: 170, damping: 20 } as const);

  return (
    <div
      ref={ref}
      role={shot ? "button" : undefined}
      tabIndex={shot ? 0 : undefined}
      aria-pressed={shot ? flipped : undefined}
      aria-label={
        shot
          ? flipped
            ? `Show ${title} cover`
            : `Show ${title} screenshot`
          : undefined
      }
      data-cursor={shot ? "peek" : undefined}
      className="w-full max-w-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
      onPointerDown={(e) => {
        lastPointer.current = e.pointerType;
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && shot) setFlipped(true);
      }}
      onPointerMove={onMove}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && shot) setFlipped(false);
        px.set(0.5);
        py.set(0.5);
      }}
      onClick={() => {
        // A mouse already flips on hover; clicks are for touch and pen.
        if (!shot || lastPointer.current === "mouse") return;
        setFlipped((f) => !f);
      }}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        if (!shot) return;
        lastPointer.current = "keyboard";
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setFlipped((f) => !f);
        }
      }}
    >
      {/* The slow float: the whole laptop drifts a few pixels up and down */}
      <motion.div
        className="relative mx-auto"
        style={{ width: BOX_W * scale, height: BOX_H * scale }}
        animate={reduce ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      >
        <div
          className="absolute left-0 top-0"
          style={{
            width: BOX_W,
            height: BOX_H,
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
            perspective: 2000,
          }}
        >
          {/* Ground shadow */}
          <div
            aria-hidden="true"
            className="absolute rounded-full bg-ink/30 blur-md"
            style={{ left: 40, top: 428, width: 520, height: 24 }}
          />

          {/* Everything below is positioned relative to the hinge line */}
          <motion.div
            className="absolute"
            style={{
              left: LEFT,
              top: HINGE_Y,
              width: W,
              height: 0,
              transformStyle: "preserve-3d",
              rotateX: tiltOn ? rotX : -14,
              rotateY: tiltOn ? rotY : -6,
            }}
          >
            {/* Base: the deck lying flat, with keys and trackpad */}
            <div
              aria-hidden="true"
              className="absolute rounded-b-[22px] border-2 border-ink"
              style={{
                left: 0,
                top: 1,
                width: W,
                height: D,
                transformOrigin: "50% 0%",
                transform: "rotateX(90deg)",
                backgroundColor: deck,
                backgroundImage:
                  "linear-gradient(to bottom, rgba(20,17,15,0.16), rgba(20,17,15,0) 22%)",
              }}
            >
              <div
                className="absolute inset-x-7 top-7 rounded-md border-2 border-ink"
                style={{
                  height: "54%",
                  backgroundColor: "var(--color-paper)",
                  backgroundImage:
                    "linear-gradient(var(--color-ink) 2px, transparent 2px), linear-gradient(90deg, var(--color-ink) 2px, transparent 2px)",
                  backgroundSize: "28px 28px",
                }}
              />
              <div
                className="absolute bottom-6 left-1/2 w-[36%] -translate-x-1/2 rounded-lg border-2 border-ink bg-paper"
                style={{ height: "24%" }}
              />
              {/* Light from the screen */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-b-[22px]"
                style={{
                  opacity: deckLight,
                  background:
                    "linear-gradient(to bottom, rgba(255,255,255,0.7), rgba(255,255,255,0) 60%)",
                }}
              />
            </div>

            {/* Base: the front edge and the two sides give it thickness */}
            <div
              aria-hidden="true"
              className="absolute rounded-b-xl border-2 border-ink"
              style={{
                left: 0,
                top: 1,
                width: W,
                height: T,
                transform: `translateZ(${D}px)`,
                backgroundColor: edge,
              }}
            >
              <span className="absolute left-1/2 top-0 h-1.5 w-24 -translate-x-1/2 rounded-b-md border-x-2 border-b-2 border-ink bg-paper" />
            </div>
            {[0, W].map((x) => (
              <div
                key={x}
                aria-hidden="true"
                className="absolute border-y-2 border-ink"
                style={{
                  left: x,
                  top: 1,
                  width: D,
                  height: T,
                  transformOrigin: "0% 0%",
                  transform: "rotateY(-90deg)",
                  backgroundColor: edge,
                }}
              />
            ))}

            {/* Lid: hinged at its bottom edge, opens as you scroll */}
            <motion.div
              className="absolute"
              style={{
                left: 0,
                top: -H,
                width: W,
                height: H,
                transformOrigin: "50% 100%",
                transformStyle: "preserve-3d",
                rotateX: lid,
              }}
            >
              {/* Screen side */}
              <div
                className="absolute inset-0 rounded-t-2xl border-2 border-ink bg-ink p-3.5"
                style={hidden}
              >
                <div className="relative h-full w-full overflow-hidden rounded-md bg-ink">
                  <motion.div
                    className="absolute inset-0"
                    animate={
                      shot
                        ? { x: flipped ? "-16%" : "0%", scale: flipped ? 0.95 : 1, opacity: flipped ? 0.5 : 1 }
                        : undefined
                    }
                    transition={transition}
                  >
                    <ImageSlot
                      src={cover.src}
                      alt={cover.alt}
                      accent={accent}
                      label="cover coming soon"
                      className="h-full w-full object-contain"
                    />
                  </motion.div>

                  {shot && (
                    <motion.div
                      className="absolute inset-0"
                      animate={{ x: flipped ? "0%" : "102%" }}
                      transition={transition}
                    >
                      <ImageSlot
                        src={shot.src}
                        alt={shot.alt}
                        accent={accent}
                        label="screenshot coming soon"
                        className="h-full w-full bg-ink object-contain"
                      />
                    </motion.div>
                  )}

                  {shot && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-2 left-2 z-10 rounded-full border-2 border-ink bg-paper px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest"
                    >
                      {flipped ? "Screenshot" : "Cover"}
                    </span>
                  )}

                  {/* Glass sheen */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(115deg, rgba(255,255,255,0.16), rgba(255,255,255,0) 38%)",
                    }}
                  />

                  {/* Power-on: black while the lid is nearly shut, clears as it opens */}
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 bg-ink"
                    style={{ opacity: screenDark }}
                  />
                </div>
                <span className="absolute left-1/2 top-1.5 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-paper/50" />
              </div>

              {/* Outside of the lid, seen when it is closed */}
              <div
                className="absolute inset-0 grid place-items-center rounded-t-2xl border-2 border-ink bg-paper"
                style={{ ...hidden, transform: "rotateY(180deg)" }}
              >
                <span
                  className="grid h-16 w-16 place-items-center rounded-full border-2 border-ink"
                  style={{ backgroundColor: accent }}
                >
                  <span className="h-5 w-5 rounded-full border-2 border-ink bg-paper" />
                </span>
                <span className="absolute bottom-4 font-mono text-xs uppercase tracking-widest">
                  {url}
                </span>
              </div>
            </motion.div>

            {/* Hinge bar, covering the join between lid and base */}
            <div
              aria-hidden="true"
              className="absolute rounded-full bg-ink"
              style={{
                left: W * 0.08,
                top: -6,
                width: W * 0.84,
                height: 12,
                transform: "translateZ(1px)",
              }}
            />
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}