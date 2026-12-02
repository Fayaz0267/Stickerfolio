import { useEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { SITE } from "../content/site";
import { useMedia } from "../lib/useMedia";
import { StarSticker } from "./stickers/shapes";

type Row = { label: string; value: string; href: string; ext?: boolean; download?: boolean };

const pretty = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

const candidates: Array<Row | null> = [
  SITE.email ? { label: "Email", value: SITE.email, href: `mailto:${SITE.email}` } : null,
  SITE.phone && SITE.phoneHref
    ? { label: "Phone", value: SITE.phone, href: SITE.phoneHref }
    : null,
  SITE.linkedinUrl
    ? { label: "LinkedIn", value: pretty(SITE.linkedinUrl), href: SITE.linkedinUrl, ext: true }
    : null,
  SITE.githubUrl
    ? { label: "GitHub", value: pretty(SITE.githubUrl), href: SITE.githubUrl, ext: true }
    : null,
  SITE.resumeUrl
    ? { label: "Résumé", value: "Download PDF", href: SITE.resumeUrl, download: true }
    : null,
];

const rows: Row[] = candidates.filter((r): r is Row => r !== null);

const face =
  "absolute inset-0 overflow-hidden rounded-2xl border-2 border-ink shadow-[5px_5px_0_0_var(--color-ink)]";
const hidden = {
  backfaceVisibility: "hidden" as const,
  WebkitBackfaceVisibility: "hidden" as const,
};

export default function BusinessCard() {
  const reduce = !!useReducedMotion();
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const tiltOn = fine && !reduce;

  const wrapRef = useRef<HTMLDivElement>(null);
  const seen = useInView(wrapRef, { once: true, margin: "0px 0px -15% 0px" });
  const [flipped, setFlipped] = useState(false);

  // The flip, with a springy overshoot.
  const flip = useMotionValue(0);
  useEffect(() => {
    const controls = animate(
      flip,
      flipped ? 180 : 0,
      reduce ? { duration: 0.01 } : { type: "spring", stiffness: 110, damping: 15 },
    );
    return () => controls.stop();
  }, [flipped, reduce, flip]);

  // Tilt toward the cursor, added on top of the flip.
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const tiltY = useSpring(
    useTransform(px, [0, 1], [-12, 12]),
    { stiffness: 140, damping: 16 },
  );
  const tiltX = useSpring(
    useTransform(py, [0, 1], [10, -10]),
    { stiffness: 140, damping: 16 },
  );
  const rotateY = useTransform([flip, tiltY], (v: number[]) => v[0] + v[1]);

  // A foil shine that slides with the cursor.
  const shineX = useTransform(px, [0, 1], [10, 90]);
  const shinePos = useMotionTemplate`${shineX}% 50%`;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!tiltOn || !wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };

  const onCardClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target instanceof Element && e.target.closest("a, button")) return;
    setFlipped((f) => !f);
  };

  return (
    <div className="flex w-full flex-col items-center">
      <div
        ref={wrapRef}
        data-cursor="flip"
        className="w-full max-w-[26rem]"
        style={{ perspective: 1100 }}
        onPointerMove={onMove}
        onPointerLeave={() => {
          px.set(0.5);
          py.set(0.5);
        }}
        onClick={onCardClick}
      >
        <motion.div
          className="relative aspect-[7/4] w-full"
          style={{
            transformStyle: "preserve-3d",
            rotateY: reduce ? flip : rotateY,
            rotateX: tiltOn ? tiltX : 0,
            willChange: "transform",
          }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 50, scale: 0.92 }}
          animate={seen ? { opacity: 1, y: 0, scale: 1 } : undefined}
          transition={
            reduce ? { duration: 0.3 } : { type: "spring", stiffness: 110, damping: 14 }
          }
        >
          {/* Front */}
          <div className={`${face} bg-paper`} style={hidden} inert={flipped}>
            <div className="flex h-full flex-col justify-between p-5 md:p-6">
              <div className="flex items-start justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink bg-signal font-mono text-xs font-bold">
                  {SITE.shortName}
                </span>
                <StarSticker size={48} />
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold leading-[1.05] tracking-tight md:text-[1.7rem]">
                  {SITE.name}
                </p>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-widest md:text-xs">
                  {SITE.role}
                </p>
              </div>
              <p className="font-mono text-[10px] uppercase tracking-widest opacity-70">
                {SITE.location}
              </p>
            </div>

            {/* Foil shine */}
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  "linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(255,255,255,0.55) 45%, rgba(255,90,31,0.22) 55%, rgba(255,255,255,0) 70%)",
                backgroundSize: "260% 100%",
                backgroundPosition: shinePos,
              }}
            />
          </div>

          {/* Back */}
          <div
            className={`${face} bg-ink text-paper`}
            style={{ ...hidden, transform: "rotateY(180deg)" }}
            inert={!flipped}
          >
            <div className="flex h-full flex-col p-5 md:p-6">
              <p className="font-mono text-[10px] uppercase tracking-widest text-signal">
                Let’s talk
              </p>
              <ul className="mt-2 flex-1">
                {rows.map((r) => (
                  <li key={r.label}>
                    <a
                      href={r.href}
                      {...(r.ext ? { target: "_blank", rel: "noreferrer" } : {})}
                      {...(r.download ? { download: true } : {})}
                      className="flex items-center justify-between gap-3 border-t border-paper/25 py-1.5 text-xs transition-colors hover:text-signal md:text-sm"
                    >
                      <span className="font-mono text-[10px] uppercase tracking-widest opacity-70">
                        {r.label}
                      </span>
                      <span className="truncate">{r.value}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </motion.div>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        className="btn btn-sm mt-6"
      >
        {flipped ? "Show the front" : "Flip the card"}
        <span aria-hidden="true">↻</span>
      </button>
    </div>
  );
}