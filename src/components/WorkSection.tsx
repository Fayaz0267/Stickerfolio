import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  motion,
  useMotionTemplate,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { CASE_STUDIES, LIGHT_PROJECTS } from "../content/site";
import type { Project } from "../content/site";
import { coverSrc } from "../lib/assets";
import type { FlexCarouselControl } from "./FlexCarousel";
import { useMedia } from "../lib/useMedia";
import ImageSlot from "./ImageSlot";
import Reveal from "./Reveal";
import WordReveal from "./WordReveal";

// Loaded only when the Work section is on the page, so the 3D library stays out of the first load.
const FlexCarousel = lazy(() => import("./FlexCarousel"));
// Falling light behind the carousel. Loaded lazily, and only on wide screens with motion allowed.
// To remove it: delete this line, the Lightfall block in the panel, and Lightfall.jsx/.css/.d.ts.
const Lightfall = lazy(() => import("./Lightfall"));

/*
  The Work section, pinned and driven by scroll
  ---------------------------------------------
  - The page stops at this section. As you keep scrolling, the carousel moves from the first
    project to the last. Once the last project is in the middle, the page carries on to the next
    section.
  - The section opens up as it arrives: the side gaps and rounded corners shrink to nothing, so
    the pinned panel is full width.
  - Clicking the card in the middle opens its case study (a side card slides to the middle first).
    A project with no case study opens its live demo, or its GitHub, in a new tab instead.
  - Browsers without WebGL2 get a normal, unpinned row of covers that link the same way.
  - The old list + laptop version is saved as WorkSectionList.tsx.bak.
*/

// How much page scroll it takes to move from one project to the next, in screen heights.
const SCREENS_PER_STEP = 0.7;

const pad = (n: number) => String(n).padStart(2, "0");

/** Where a project goes when you click it: its case study, else a new tab, else nowhere. */
function destination(p: Project): { to?: string; href?: string } {
  const id = p.caseStudyId ?? p.id;
  if (CASE_STUDIES.some((c) => c.id === id)) return { to: `/work/${id}` };
  const href = p.demoUrl ?? p.githubUrl;
  return href ? { href } : {};
}

/** True when this browser can run the carousel (it needs WebGL2). */
function canRunCarousel() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

/** Plain scrollable row of covers, for browsers without WebGL2. */
function CoverRow({ projects }: { projects: Project[] }) {
  return (
    <ul className="-mx-6 flex snap-x gap-4 overflow-x-auto px-6 pb-4 md:-mx-12 md:px-12">
      {projects.map((p) => {
        const dest = destination(p);
        const card = (
          <>
            <ImageSlot
              src={coverSrc(p)}
              alt={`${p.title} cover`}
              accent={p.accent}
              label="cover coming soon"
              className="aspect-[4/3] w-full object-cover"
            />
            <span className="block px-4 py-3 font-display text-lg font-extrabold">{p.title}</span>
          </>
        );
        const cls =
          "block w-full overflow-hidden rounded-2xl border-2 border-paper/30 text-left transition-colors hover:border-signal";
        return (
          <li key={p.id} className="w-[78%] shrink-0 snap-center md:w-[44%]">
            {dest.to ? (
              <Link to={dest.to} className={cls}>
                {card}
              </Link>
            ) : dest.href ? (
              <a href={dest.href} target="_blank" rel="noreferrer" className={cls}>
                {card}
              </a>
            ) : (
              <div className={cls}>{card}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function WorkSection() {
  const reduce = !!useReducedMotion();
  const navigate = useNavigate();

  const projects = LIGHT_PROJECTS;
  const total = projects.length;
  const glOk = useMemo(canRunCarousel, []);
  const wideScreen = useMedia("(min-width: 768px)");

  const sectionRef = useRef<HTMLElement>(null);
  const control = useRef<FlexCarouselControl | null>(null);

  // 0 → 1 across the whole time the panel is pinned.
  const { scrollYProgress: pinned } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });
  useMotionValueEvent(pinned, "change", (v) => control.current?.setProgress(v));

  // The carousel loads a moment after the section, so hand it the current position once it is there.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (control.current) {
        control.current.setProgress(pinned.get());
        window.clearInterval(id);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [pinned]);

  // The panel opens up as the section arrives: side gaps and rounded corners go to zero.
  const { scrollYProgress: enter } = useScroll({
    target: sectionRef,
    offset: ["start 0.95", "start 0.05"],
  });
  // This used to animate padding and border-radius, which changed the panel's size on every frame, so
  // the carousel and the falling light had to resize and redraw their 3D scenes while you scrolled in
  // (that was the stutter). Now the panel is always full size and only a clip-path changes: nothing
  // is laid out again and the scenes are never resized.
  const gapX = useTransform(enter, [0, 1], [20, 0]);
  const gapY = useTransform(enter, [0, 1], [48, 0]);
  const corner = useTransform(enter, [0, 1], [48, 0]);
  const clip = useMotionTemplate`inset(${gapY}px ${gapX}px round ${corner}px)`;

  // The falling light only starts once the panel has opened up, so it never competes with that move.
  const [lightOn, setLightOn] = useState(false);
  useMotionValueEvent(enter, "change", (v) => {
    if (v > 0.9) setLightOn(true);
  });

  // One card per project for the carousel.
  const carouselItems = useMemo(
    () =>
      projects.map((p) => ({
        src: coverSrc(p),
        alt: `${p.title} cover`,
        title: p.title,
        subtitle: p.category,
      })),
    [projects],
  );

  if (total === 0) return null;

  const open = (i: number) => {
    const dest = destination(projects[i]);
    if (dest.to) navigate(dest.to);
    else if (dest.href) window.open(dest.href, "_blank", "noopener,noreferrer");
  };

  const heading = (
    <Reveal>
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <p className="font-mono text-xs uppercase tracking-widest">Selected work ({pad(total)})</p>
        <h2 className="font-display text-[clamp(1.75rem,3.2vw,2.75rem)] font-extrabold leading-none tracking-tight">
          <WordReveal text="Things I’ve built" />
        </h2>
      </div>
    </Reveal>
  );

  /* No WebGL2: a normal section, nothing pinned. */
  if (!glOk) {
    return (
      <section id="work" className="bg-ink text-paper">
        <div className="px-6 py-16 md:px-12 md:py-24">
          {heading}
          <div className="mt-10">
            <CoverRow projects={projects} />
          </div>
        </div>
      </section>
    );
  }

  return (
    <motion.section
      ref={sectionRef}
      id="work"
      className="relative"
      style={{ height: `calc(100svh + ${(total - 1) * SCREENS_PER_STEP * 100}svh)` }}
    >
      <div className="sticky top-0 h-svh">
        <motion.div
          className="relative flex h-full flex-col overflow-hidden bg-ink text-paper"
          style={reduce ? undefined : { clipPath: clip, willChange: "clip-path" }}
        >
          {/* Falling light behind everything. Soft and low, so it never competes with the covers. */}
          {!reduce && wideScreen && lightOn && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <Suspense fallback={null}>
                <Lightfall
                  colors={["#f4f1ea"]}
                  backgroundColor="#ff5a1f"
                  backgroundGlow={0}
                  speed={0.2}
                  streakCount={5}
                  density={1}
                  streakWidth={0.7}
                  twinkle={0.25}
                  headGlow={0.4}
                  bloom={0.25}
                  glow={0.8}
                  opacity={0.6}
                  depth={0.6}
                  fade={0.35}
                  lens={0.3}
                  mouseStrength={0.25}
                  holdToWarp={false}
                  intro={false}
                  dpr={1.5}
                />
              </Suspense>
            </div>
          )}

          <div className="relative px-6 pt-20 md:px-12">{heading}</div>

          {/* The carousel fills the space under the heading. Its title and counter sit under the row. */}
          <div className="relative min-h-0 flex-1">
            <Suspense fallback={null}>
              <FlexCarousel
                items={carouselItems}
                preset="liquid"
                intro="rise"
                fit="natural"
                cardHeight={0.62}
                bend={0.14}
                dispersion={0.15}
                gap={16}
                radius={20}
                squeeze={0.2}
                focusOnClick={false}
                captureWheel={false}
                controlRef={control}
                onSelect={open}
              />
            </Suspense>
          </div>

          <p className="relative px-6 pb-4 pt-1 text-center font-mono text-[11px] uppercase tracking-widest opacity-60">
            Keep scrolling to move through the projects. Click a card to open its case study.
          </p>
        </motion.div>
      </div>
    </motion.section>
  );
}