import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { gsap, ScrollTrigger } from "../lib/gsap";
import { MANIFESTO, MANIFESTO_HIGHLIGHT, PROCESS } from "../content/site";
import type { ProcessStep } from "../content/site";
import Reveal from "./Reveal";
import WordReveal from "./WordReveal";
import {
  BuildVisual,
  DesignVisual,
  RefineVisual,
  UnderstandVisual,
} from "./process/StepVisuals";
import { FaceSticker } from "./stickers/shapes";

const pad = (n: number) => String(n).padStart(2, "0");
const norm = (w: string) => w.replace(/[.,;:!?]+$/, "").toLowerCase();

// Picks the panel by the step's title; anything unrecognised takes panels in order.
// This is its own component (rather than a function that returns a component) so React never
// creates a new component type while rendering.
function StepVisual({ title, i, live }: { title: string; i: number; live: boolean }) {
  const t = title.toLowerCase();
  if (/(understand|discover|research|listen|plan)/.test(t)) return <UnderstandVisual live={live} />;
  if (/design/.test(t)) return <DesignVisual live={live} />;
  if (/(build|develop|code|implement)/.test(t)) return <BuildVisual live={live} />;
  if (/(refine|polish|ship|launch|test)/.test(t)) return <RefineVisual live={live} />;

  switch (i % 4) {
    case 0:
      return <UnderstandVisual live={live} />;
    case 1:
      return <DesignVisual live={live} />;
    case 2:
      return <BuildVisual live={live} />;
    default:
      return <RefineVisual live={live} />;
  }
}

function Step({
  step,
  i,
  total,
  reduce,
}: {
  step: ProcessStep;
  i: number;
  total: number;
  reduce: boolean;
}) {
  const ref = useRef<HTMLLIElement>(null);
  // Not "once": the looping panel pauses while the card is off screen.
  const live = useInView(ref, { margin: "0px 0px -10% 0px" });

  // The node fills with orange as the rail's tip passes it.
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 65%", "start 52%"],
  });
  const fill = useTransform(scrollYProgress, (v) => (reduce ? 1 : v));

  return (
    <li ref={ref} className="relative pb-10 last:pb-0 md:pb-14">
      <span
        aria-hidden="true"
        className="absolute -left-14 top-5 grid h-10 w-10 place-items-center overflow-hidden rounded-full border-2 border-ink bg-paper font-mono text-xs shadow-[3px_3px_0_0_var(--color-ink)] md:-left-20 md:h-12 md:w-12 md:text-sm"
      >
        <motion.span className="absolute inset-0 rounded-full bg-signal" style={{ scale: fill }} />
        <span className="relative">{pad(i + 1)}</span>
      </span>

      <Reveal from="right">
        <article className="grid gap-5 rounded-3xl border-2 border-ink bg-paper p-5 shadow-[5px_5px_0_0_var(--color-ink)] transition-transform duration-500 hover:-translate-y-1 md:grid-cols-[1fr_15rem] md:gap-7 md:p-7">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest opacity-70">
              Step {pad(i + 1)} of {pad(total)}
            </p>
            <h3 className="mt-2 font-display text-3xl font-extrabold leading-tight tracking-tight md:text-5xl">
              {step.title}
            </h3>
            <p className="mt-3 max-w-xl text-lg leading-snug md:text-xl">{step.text}</p>
          </div>

          <div className="h-36 overflow-hidden rounded-2xl border-2 border-ink md:h-auto md:min-h-40">
            <StepVisual title={step.title} i={i} live={live} />
          </div>
        </article>
      </Reveal>
    </li>
  );
}

/** The list of steps, with a rail that fills and a sticker that rides along it. */
function Journey({ steps }: { steps: ProcessStep[] }) {
  const reduce = !!useReducedMotion();
  const listRef = useRef<HTMLOListElement>(null);
  const [h, setH] = useState(0);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const measure = () => setH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 0 when the list's top reaches 65% down the screen, 1 when its bottom does.
  const { scrollYProgress } = useScroll({
    target: listRef,
    offset: ["start 65%", "end 65%"],
  });
  const travelY = useTransform(scrollYProgress, [0, 1], [0, h]);

  return (
    <ol ref={listRef} className="relative pl-14 md:pl-20">
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-5 top-0 w-[3px] -translate-x-1/2 bg-ink/15 md:left-6"
      />
      <motion.span
        aria-hidden="true"
        className="absolute bottom-0 left-5 top-0 w-[3px] origin-top -translate-x-1/2 bg-signal md:left-6"
        style={{ scaleY: reduce ? 1 : scrollYProgress }}
      />
      {!reduce && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute left-5 top-0 z-10 -ml-[18px] -mt-[18px] md:left-6"
          style={{ y: travelY }}
        >
          <div className="hero-float">
            <FaceSticker size={36} />
          </div>
        </motion.span>
      )}

      {steps.map((s, i) => (
        <Step key={s.title} step={s} i={i} total={steps.length} reduce={reduce} />
      ))}
    </ol>
  );
}

export default function HowIWork() {
  const pinRef = useRef<HTMLDivElement>(null);
  const text = MANIFESTO.trim();
  const words = text ? text.split(/\s+/) : [];

  // Find the highlight phrase inside the manifesto.
  const target = MANIFESTO_HIGHLIGHT.trim().split(/\s+/).filter(Boolean);
  let hlStart = -1;
  for (let i = 0; target.length > 0 && i + target.length <= words.length; i++) {
    if (target.every((t, k) => norm(words[i + k]) === t.toLowerCase())) {
      hlStart = i;
      break;
    }
  }
  const hlEnd = hlStart >= 0 ? hlStart + target.length - 1 : -1;

  useLayoutEffect(() => {
    const el = pinRef.current;
    if (!el || words.length === 0) return;

    const mm = gsap.matchMedia();

    // Words fill from faint to solid, then the highlighter wipes in.
    const run = (pin: boolean) => {
      const spans = el.querySelectorAll("[data-word]");
      const bars = el.querySelectorAll("[data-hl]");
      const paragraph = el.querySelector("[data-manifesto]");
      if (!paragraph) return;

      const tl = gsap.timeline({
        scrollTrigger: pin
          ? { trigger: el, start: "top top", end: "+=140%", scrub: true, pin: true }
          : { trigger: paragraph, start: "top 85%", end: "bottom 40%", scrub: true },
      });
      tl.fromTo(
        spans,
        { opacity: 0.15 },
        { opacity: 1, ease: "none", duration: 0.4, stagger: 0.1 },
      );
      if (bars.length > 0) {
        tl.fromTo(
          bars,
          { scaleX: 0 },
          { scaleX: 1, ease: "none", duration: 0.6, stagger: 0.3 },
          ">",
        );
      }
    };

    // Desktop with a mouse: pin the section while it plays.
    mm.add(
      "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
      () => run(true),
      el,
    );
    // Phones and touch tablets: no pinning. It plays as the paragraph travels up the screen.
    mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => run(false), el);
    mm.add(
      "(min-width: 768px) and (pointer: coarse) and (prefers-reduced-motion: no-preference)",
      () => run(false),
      el,
    );

    document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => mm.revert();
  }, [words.length]);

  if (words.length === 0 && PROCESS.length === 0) return null;

  return (
    <section id="process" aria-label="How I work">
      {words.length > 0 && (
        <div
          ref={pinRef}
          className="flex min-h-[70svh] flex-col justify-center px-6 py-20 md:min-h-[100svh] md:px-10"
        >
          <p className="font-mono text-xs uppercase tracking-widest">How I work</p>
          <p
            data-manifesto
            className="mt-6 max-w-6xl font-display text-[clamp(2rem,5.2vw,5rem)] font-extrabold leading-[1.05] tracking-tight"
          >
            {words.map((w, i) => {
              const marked = hlStart >= 0 && i >= hlStart && i <= hlEnd;
              return (
                <Fragment key={i}>
                  <span data-word className="relative isolate inline-block">
                    {marked && (
                      <span
                        data-hl
                        aria-hidden="true"
                        className="absolute bottom-[8%] left-[-0.05em] -z-10 h-[40%] origin-left bg-signal"
                        style={{ right: i === hlEnd ? "-0.05em" : "-0.3em" }}
                      />
                    )}
                    {w}
                  </span>{" "}
                </Fragment>
              );
            })}
          </p>
        </div>
      )}

      {PROCESS.length > 0 && (
        <div className="px-6 py-16 md:px-10 md:py-28">
          <div className="grid gap-10 md:grid-cols-[1fr_2fr] md:gap-16">
            <div className="md:sticky md:top-28 md:self-start">
              <Reveal>
                <p className="font-mono text-xs uppercase tracking-widest">Process</p>
                <h2 className="mt-4 font-display text-[clamp(3rem,8vw,7rem)] font-extrabold leading-[0.9] tracking-tight">
                  <WordReveal text="The process" />
                </h2>
                <p className="mt-4 max-w-xs text-lg md:text-xl">
                  {PROCESS.length} steps, from a rough idea to something people can use.
                </p>
              </Reveal>
            </div>

            <Journey steps={PROCESS} />
          </div>
        </div>
      )}
    </section>
  );
}