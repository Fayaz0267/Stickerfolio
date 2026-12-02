import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, PointerEvent, ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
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
import Roll from "./Roll";
import ProjectLaptop from "./ProjectLaptop";
import { CASE_STUDIES } from "../content/site";
import type { Project } from "../content/site";
import { coverSrc, screenSrc } from "../lib/assets";
import { useMedia } from "../lib/useMedia";

/*
  Project card, one palette.

  Why the old one felt mixed: every card switched between three surfaces (paper, orange, blue), and
  the laptop area added the project's own colour, white glows and white-outlined text on top of that.

  Now every card uses the same three colours of the Sticker Desk brief:
    - paper  = the card
    - ink    = every outline, shadow and piece of text
    - signal = the one accent: the category sticker and the laptop "desk mat"
  The project's own colour only appears in two small places (the dot in the address chip and inside the
  laptop), so each project still has an identity without fighting the card.

  Kept from before: same props, same data-* hooks for WorkSection, the order content arrives in, the
  cursor light, the magnetic button, the whole-card click, the lid opening on scroll, the count-up
  numbers, the word-by-word title, the laptop tilting toward the cursor, the spinning badge, the sparkles.

  New: the laptop sits on its own framed panel with a dot grid, the three numbers share one ruled strip,
  the small index is quieter, and tags fill with the accent on hover.
*/

// The cursor light is always a soft orange, because the card is always paper.
const GLOW = "rgba(255,90,31,0.14)";

const pad = (n: number) => String(n).padStart(2, "0");
const hostOf = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

const btn = "btn btn-ghost";
const btnPrimary = "btn";

// Splits a summary into sentences, so the first can be the lead and the rest can sit under it.
function sentences(text: string) {
  const parts = text.match(/[^.!?]+(?:[.!?]+|$)/g)?.map((s) => s.trim()).filter(Boolean);
  return parts && parts.length > 0 ? parts : [text];
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={btn}>
      {children}
      <span aria-hidden="true" className="g-ne">↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function parseStat(v: string) {
  const m = v.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const n = Number(m[2].replace(/,/g, ""));
  return Number.isFinite(n) ? { pre: m[1], n, post: m[3] } : null;
}

/** Counts a number up once `run` becomes true. Text with no number is shown as is. */
function CountUp({ value, run, reduce }: { value: string; run: boolean; reduce: boolean }) {
  const parts = useMemo(() => parseStat(value), [value]);
  const target = parts?.n ?? 0;
  const mv = useMotionValue(reduce ? target : 0);
  const text = useTransform(mv, (v) =>
    parts ? `${parts.pre}${Math.round(v).toLocaleString("en-US")}${parts.post}` : value,
  );

  useEffect(() => {
    if (!parts) return;
    if (reduce) {
      mv.set(target);
      return;
    }
    if (!run) return;
    const controls = animate(mv, target, { duration: 1.5, ease: "easeOut" });
    return () => controls.stop();
  }, [parts, reduce, run, target, mv]);

  return parts ? <motion.span>{text}</motion.span> : <>{value}</>;
}

/** Slides up and fades in once `show` is true. */
function Rise({
  show,
  delay,
  reduce,
  className,
  children,
}: {
  show: boolean;
  delay: number;
  reduce: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28 }}
      animate={show ? { opacity: 1, y: 0 } : undefined}
      transition={
        reduce
          ? { duration: 0.3 }
          : { type: "spring", stiffness: 120, damping: 18, delay }
      }
    >
      {children}
    </motion.div>
  );
}

/** The title, one word at a time rising through a mask. */
function Title({ text, show, reduce }: { text: string; show: boolean; reduce: boolean }) {
  if (reduce) return <>{text}</>;
  const words = text.split(" ");
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <Fragment key={i}>
            {/* The mask has room below for letters like g and y, and cancels it out again with a
                negative margin, so lines keep their spacing and never touch. */}
            <span className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-bottom">
              <motion.span
                className="inline-block"
                initial={{ y: "130%" }}
                animate={{ y: show ? "0%" : "130%" }}
                transition={{ type: "spring", stiffness: 140, damping: 18, delay: 0.15 + i * 0.08 }}
              >
                {w}
              </motion.span>
            </span>
            {i < words.length - 1 && " "}
          </Fragment>
        ))}
      </span>
    </>
  );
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

/** One cell of the numbers strip: label on top, number underneath. */
function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="min-w-0 px-3 py-2.5 md:px-4">
      <span className="block font-mono text-[10px] uppercase tracking-widest opacity-60">
        {label}
      </span>
      <span className="mt-0.5 block truncate font-display text-lg font-extrabold leading-tight md:text-xl">
        {children}
      </span>
    </li>
  );
}

/** A round sticker with text running around its edge. It spins slowly, and faster on hover. */
function SpinBadge({
  label,
  to,
  href,
  reduce,
}: {
  label: string;
  to?: string;
  href?: string;
  reduce: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const text = `${label} • ${label} • `.toUpperCase();
  const [fast, setFast] = useState(false);

  const face = (
    <>
      <svg
        viewBox="0 0 120 120"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <defs>
          <path id={uid} d="M 60,60 m -42,0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0" />
        </defs>
        <motion.g
          animate={reduce ? undefined : { rotate: 360 }}
          transition={{ duration: fast ? 5 : 16, repeat: Infinity, ease: "linear" }}
        >
          <text className="fill-current font-mono" fontSize="9.5" fontWeight="700">
            <textPath href={`#${uid}`} textLength="262" lengthAdjust="spacing">
              {text}
            </textPath>
          </text>
        </motion.g>
      </svg>
      <span
        aria-hidden="true"
        className="relative grid h-10 w-10 place-items-center rounded-full bg-ink text-lg text-paper md:h-12 md:w-12"
      >
        ↗
      </span>
    </>
  );

  const cls =
    "relative grid h-24 w-24 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-[3px_3px_0_0_var(--color-ink)] transition-transform duration-200 hover:scale-110 md:h-28 md:w-28";
  const handlers = {
    onPointerEnter: () => setFast(true),
    onPointerLeave: () => setFast(false),
    onFocus: () => setFast(true),
    onBlur: () => setFast(false),
  };

  if (to) {
    return (
      <Link to={to} className={cls} aria-label={label} {...handlers}>
        {face}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cls} aria-label={`${label} (opens in a new tab)`} {...handlers}>
      {face}
    </a>
  );
}

/** A little four-point star that drifts up and down. */
function Sparkle({
  className,
  tone,
  delay,
  reduce,
}: {
  className: string;
  tone: "ink" | "paper";
  delay: number;
  reduce: boolean;
}) {
  return (
    <motion.span
      aria-hidden="true"
      className={`pointer-events-none absolute z-0 select-none font-display leading-none ${
        tone === "ink" ? "text-ink" : "text-paper"
      } ${className}`}
      animate={reduce ? undefined : { y: [0, -10, 0], rotate: [0, 20, 0], scale: [1, 1.15, 1] }}
      transition={{ duration: 4 + delay, repeat: Infinity, ease: "easeInOut", delay }}
    >
      ✦
    </motion.span>
  );
}

type Props = { project: Project; index: number; total: number };

export default function ProjectCard({ project, index, total }: Props) {
  const reduce = !!useReducedMotion();
  const navigate = useNavigate();
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const stacked = useMedia("(min-width: 768px)");

  const articleRef = useRef<HTMLElement>(null);
  const seen = useInView(articleRef, { once: true, margin: "0px 0px -20% 0px" });

  // Desktop stacks the cards (handled in WorkSection). Phones get a scroll-linked tilt-in.
  const { scrollYProgress } = useScroll({
    target: articleRef,
    offset: ["start end", "start 0.6"],
  });
  const tiltY = useTransform(scrollYProgress, [0, 1], [90, 0]);
  const tiltRotate = useTransform(scrollYProgress, [0, 1], [index % 2 ? 4 : -4, 0]);
  const tiltScale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);
  const tiltOpacity = useTransform(scrollYProgress, [0, 0.7], [0.3, 1]);
  // The laptop lid opens as the card scrolls in. Reduced motion: fully open.
  const one = useMotionValue(1);
  const openProgress = reduce ? one : scrollYProgress;
  const tiltStyle =
    stacked || reduce
      ? undefined
      : { y: tiltY, rotate: tiltRotate, scale: tiltScale, opacity: tiltOpacity };

  // A light that follows the cursor across the card.
  const gx = useMotionValue(0);
  const gy = useMotionValue(0);
  const [lit, setLit] = useState(false);
  const glow = useMotionTemplate`radial-gradient(420px circle at ${gx}px ${gy}px, ${GLOW}, transparent 60%)`;

  // The laptop tilts toward the cursor.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotY = useSpring(useTransform(px, [-0.5, 0.5], [-9, 9]), { stiffness: 140, damping: 16 });
  const rotX = useSpring(useTransform(py, [-0.5, 0.5], [7, -7]), { stiffness: 140, damping: 16 });
  const onLaptopMove = (e: PointerEvent<HTMLElement>) => {
    if (!fine || reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLaptopLeave = () => {
    px.set(0);
    py.set(0);
  };

  const study = (project.caseStudyId ?? project.id)
    ? CASE_STUDIES.find((c) => c.id === (project.caseStudyId ?? project.id))
    : undefined;
  const firstShot = study?.screens[0];
  const shot =
    study && study.screens.length > 0
      ? {
          src: screenSrc(study.id, firstShot ?? {}, 0),
          alt: firstShot?.caption ?? `${project.title} screenshot`,
        }
      : null;

  const stats = study?.stats;
  const hasStats = Boolean(stats?.devTime || stats?.lines || stats?.difficultyLabel);

  const hasLinks = Boolean(study || project.demoUrl || project.githubUrl);
  const clickable = Boolean(study) && fine;
  const url = project.demoUrl
    ? hostOf(project.demoUrl)
    : project.githubUrl
      ? hostOf(project.githubUrl)
      : "preview";

  const [lead, ...rest] = sentences(project.summary);
  const more = rest.join(" ");

  // On desktop the whole card opens the case study. Buttons, links and text selection still work.
  const onCardClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!study || !fine) return;
    if (e.target instanceof Element && e.target.closest("a, button, [role='button']")) return;
    if (window.getSelection()?.toString()) return;
    navigate(`/work/${study.id}`);
  };

  return (
    <article
      ref={articleRef}
      data-card-wrap
      className="mb-8 md:sticky md:top-24 md:mb-14 md:h-[calc(100svh-8rem)] md:max-h-[44rem] md:min-h-[30rem]"
      style={{ zIndex: index + 1 }}
    >
      <motion.div data-in className="h-full" style={tiltStyle}>
        <div
          data-card
          onClick={onCardClick}
          onPointerMove={(e) => {
            if (!fine || reduce) return;
            const r = e.currentTarget.getBoundingClientRect();
            gx.set(e.clientX - r.left);
            gy.set(e.clientY - r.top);
            setLit(true);
          }}
          onPointerLeave={() => setLit(false)}
          className="relative grid h-full origin-top overflow-hidden rounded-3xl border-2 border-ink bg-paper text-ink shadow-[6px_6px_0_0_var(--color-ink)] [--on:var(--color-ink)] [--surface:var(--color-paper)] md:grid-cols-2"
        >
          {/* Dims the card once the next one covers it */}
          <span
            data-shade
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 bg-ink opacity-0"
          />

          {/* The cursor light */}
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
            style={{ background: glow }}
            animate={{ opacity: lit ? 1 : 0 }}
            transition={{ duration: 0.3 }}
          />

          {/* ---------- Text column ---------- */}
          <div data-text className="flex flex-col justify-between gap-5 p-6 md:p-8 lg:p-10">
            <div data-cursor={clickable ? "open" : undefined}>
              {/* Small index and category sticker, over a dashed rule */}
              <Rise
                show={seen}
                delay={0.05}
                reduce={reduce}
                className="flex items-center justify-between gap-3 border-b-2 border-dashed border-ink/30 pb-3"
              >
                <span className="flex items-baseline gap-1.5 font-mono text-sm font-bold tracking-widest">
                  {pad(index + 1)}
                  <span className="text-xs font-normal opacity-50">/ {pad(total)}</span>
                </span>
                <span
                  className={`inline-block rounded-full border-2 border-ink bg-signal px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-widest shadow-[2px_2px_0_0_var(--color-ink)] ${
                    index % 2 ? "rotate-2" : "-rotate-2"
                  }`}
                >
                  {project.category}
                </span>
              </Rise>

              <h3
                className="mt-5 break-words font-display text-[length:var(--t-sm)] font-extrabold leading-[1.05] tracking-tight md:text-[length:var(--t-md)]"
                style={
                  {
                    "--len": Math.max(...project.title.split(" ").map((w) => w.length)),
                    "--t-sm": "min(2.5rem, calc((100vw - 7rem) / (var(--len) * 0.62)))",
                    "--t-md":
                      "min(5.5rem, 6vw, calc((50vw - 10.5rem) / (var(--len) * 0.62)))",
                  } as CSSProperties
                }
              >
                <Title text={project.title} show={seen} reduce={reduce} />
              </h3>

              {/* The first sentence is the lead. The rest sits under it, smaller. */}
              <Rise show={seen} delay={0.4} reduce={reduce} className="mt-4 max-w-md">
                <p className="text-pretty text-lg font-semibold leading-snug md:text-xl">{lead}</p>
                {more && (
                  <p className="mt-2 text-pretty text-sm leading-relaxed opacity-75 md:text-base">
                    {more}
                  </p>
                )}
              </Rise>

              {/* The three numbers share one ruled strip, with a line between each */}
              {hasStats && stats && (
                <Rise show={seen} delay={0.5} reduce={reduce}>
                  <ul
                    aria-label="Project at a glance"
                    className="mt-5 grid max-w-md auto-cols-fr grid-flow-col divide-x-2 divide-ink overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[3px_3px_0_0_var(--color-ink)]"
                  >
                    {stats.devTime && (
                      <Cell label="Built in">
                        <CountUp value={stats.devTime} run={seen} reduce={reduce} />
                      </Cell>
                    )}
                    {stats.lines && (
                      <Cell label="Lines">
                        <CountUp value={stats.lines} run={seen} reduce={reduce} />
                      </Cell>
                    )}
                    {stats.difficultyLabel && (
                      <Cell label="Difficulty">{stats.difficultyLabel}</Cell>
                    )}
                  </ul>
                </Rise>
              )}
            </div>

            <div>
              <ul className="flex flex-wrap gap-2">
                {project.tags.map((t, k) => (
                  <motion.li
                    key={t}
                    className="rounded-full border-2 border-ink px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors duration-200 hover:bg-signal"
                    initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0 }}
                    animate={seen ? { opacity: 1, scale: 1 } : undefined}
                    whileHover={reduce ? undefined : { y: -2, rotate: k % 2 ? 3 : -3 }}
                    transition={
                      reduce
                        ? { duration: 0.3 }
                        : { type: "spring", stiffness: 300, damping: 14, delay: 0.55 + k * 0.05 }
                    }
                  >
                    {t}
                  </motion.li>
                ))}
              </ul>

              <Rise
                show={seen}
                delay={0.75}
                reduce={reduce}
                className="mt-5 flex flex-wrap items-center gap-3"
              >
                {study && (
                  <Magnetic>
                    <Link to={`/work/${study.id}`} className={btnPrimary}>
                      <Roll>Read case study</Roll>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </Magnetic>
                )}
                {project.demoUrl && (
                  <ExternalLink href={project.demoUrl}>Live demo</ExternalLink>
                )}
                {project.githubUrl && (
                  <ExternalLink href={project.githubUrl}>GitHub</ExternalLink>
                )}
                {!hasLinks && (
                  <span className="inline-flex rounded-full border-2 border-dashed border-ink px-4 py-2 font-mono text-xs uppercase tracking-widest">
                    Repo coming soon
                  </span>
                )}
              </Rise>
            </div>
          </div>

          {/* ---------- Laptop column: a framed desk-mat panel ---------- */}
          <div
            data-laptop
            className="relative p-4 pt-0 md:pl-0"
            onPointerMove={onLaptopMove}
            onPointerLeave={onLaptopLeave}
          >
            <div className="relative grid h-full min-h-[18rem] w-full place-items-center overflow-hidden rounded-2xl border-2 border-ink bg-signal">
              {/* Dot grid, like a cutting mat */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.16]"
                style={{
                  backgroundImage: "radial-gradient(var(--color-ink) 1.3px, transparent 1.4px)",
                  backgroundSize: "18px 18px",
                }}
              />

              {/* A big outlined index number, cropped by the panel edge */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-3 -top-5 select-none font-display text-[clamp(7rem,18vw,14rem)] font-extrabold leading-none opacity-25"
                style={{ WebkitTextStroke: "2px var(--color-ink)", color: "transparent" }}
              >
                {pad(index + 1)}
              </span>

              {/* Address chip. The project's own colour lives here and inside the laptop. */}
              <span className="absolute left-4 top-4 z-20 flex max-w-[65%] items-center gap-2 rounded-full border-2 border-ink bg-paper px-3 py-1 font-mono text-[11px] text-ink shadow-[2px_2px_0_0_var(--color-ink)]">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-ink"
                  style={{ backgroundColor: project.accent }}
                />
                <span className="truncate">{url}</span>
              </span>

              {/* A paper disc and a slow dashed ring behind the laptop */}
              {!reduce && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 grid place-items-center"
                  >
                    <motion.span
                      className="block h-[72%] w-[72%] rounded-full border-2 border-ink bg-paper shadow-[4px_4px_0_0_var(--color-ink)]"
                      initial={{ scale: 0 }}
                      animate={seen ? { scale: 1 } : undefined}
                      transition={{ type: "spring", stiffness: 70, damping: 14, delay: 0.2 }}
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 grid place-items-center"
                  >
                    <motion.span
                      className="block h-[88%] w-[88%] rounded-full border-2 border-dashed border-ink opacity-40"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
                    />
                  </span>
                  <Sparkle className="left-[12%] top-[26%] text-3xl" tone="paper" delay={0} reduce={reduce} />
                  <Sparkle className="right-[9%] top-[44%] text-xl" tone="ink" delay={1.2} reduce={reduce} />
                  <Sparkle className="bottom-[12%] right-[16%] text-2xl" tone="paper" delay={0.6} reduce={reduce} />
                </>
              )}

              <motion.div
                className="relative z-10 grid w-full place-items-center px-4 md:px-6"
                style={reduce ? undefined : { rotateX: rotX, rotateY: rotY, transformPerspective: 1100 }}
              >
                <ProjectLaptop
                  title={project.title}
                  accent={project.accent}
                  url={url}
                  cover={{ src: coverSrc(project), alt: `${project.title} cover` }}
                  shot={shot}
                  open={openProgress}
                />
              </motion.div>

              {/* The spinning badge: opens the case study, or the live demo if there isn't one */}
              {(study || project.demoUrl) && (
                <motion.div
                  className="absolute bottom-3 left-3 z-20 md:bottom-5 md:left-5"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0, rotate: -40 }}
                  animate={seen ? { opacity: 1, scale: 1, rotate: 0 } : undefined}
                  transition={
                    reduce
                      ? { duration: 0.3 }
                      : { type: "spring", stiffness: 200, damping: 14, delay: 0.9 }
                  }
                >
                  {study ? (
                    <SpinBadge label="Read case study" to={`/work/${study.id}`} reduce={reduce} />
                  ) : (
                    <SpinBadge label="Live demo" href={project.demoUrl} reduce={reduce} />
                  )}
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </article>
  );
}