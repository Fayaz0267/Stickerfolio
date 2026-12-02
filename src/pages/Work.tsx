import { useRef } from "react";
import type { CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import PageTransition from "../components/PageTransition";
import ImageSlot from "../components/ImageSlot";
import Reveal from "../components/Reveal";
import WordReveal from "../components/WordReveal";
import ArchitectureDiagram from "../components/ArchitectureDiagram";
import DecisionCards from "../components/DecisionCards";
import ProjectPager from "../components/ProjectPager";
import { CASE_STUDIES, CASE_STUDY_EXTRAS } from "../content/site";
import type { CaseStudy, CaseStudyExtras, StatExtra } from "../content/site";
import { coverSrc, screenSrc } from "../lib/assets";
import { useSeo } from "../lib/useSeo";

/*
  Case study page, one palette
  ----------------------------
  Same Sticker Desk colours as the rest of the site: paper, ink and one orange. The project's own
  colour only shows in small places (the full stop after the title, heading dots, the difficulty
  dots). Blue and the four-colour stat cards are gone.

  What's new:
  - The header ends with a ruled strip of the three headline numbers.
  - The cover starts as an inset rounded frame and opens to full width as you scroll to it,
    like the Work section.
  - Problem / Approach / Result get big outlined numerals.
  - Impact in numbers uses dark cards with orange labels, so they match the Work section.
  - Highlights use a plain numbered badge.
  Not changed: ArchitectureDiagram, DecisionCards and ProjectPager (I have not seen their files).
*/

const pad = (n: number) => String(n).padStart(2, "0");

// Length of the longest word, used to size big headings so they never overflow.
const longest = (s: string) => Math.max(...s.split(" ").map((w) => w.length));

// Smaller type for long stat values such as "Intermediate".
const bigSize = (s: string | undefined) => {
  const n = (s ?? "").length;
  if (n >= 10) return "text-2xl md:text-[2rem]";
  if (n >= 7) return "text-4xl md:text-5xl";
  return "text-5xl md:text-6xl";
};

const btn = "btn btn-ghost";

const h2Class =
  "font-display text-[clamp(2.5rem,7vw,6rem)] font-extrabold leading-[0.95] tracking-tight";

const eyebrow = "font-mono text-xs uppercase tracking-widest";

const CARD_TILTS = [-1.5, 1, -0.5, 1.5];

/** The cover: an inset rounded frame that opens to full width as it scrolls into view. */
function CoverFrame({ study }: { study: CaseStudy }) {
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "start 0.2"],
  });
  const inset = useTransform(scrollYProgress, [0, 1], [32, 0]);
  const radius = useTransform(scrollYProgress, [0, 1], [36, 0]);

  return (
    <motion.div
      ref={ref}
      style={reduce ? undefined : { paddingLeft: inset, paddingRight: inset }}
    >
      <motion.div
        className="overflow-hidden border-y-2 border-ink bg-ink md:border-2"
        style={reduce ? undefined : { borderRadius: radius }}
      >
        <ImageSlot
          src={coverSrc(study)}
          alt={`${study.title} cover`}
          accent={study.accent}
          label="cover coming soon"
          className="block h-auto w-full"
          placeholderClassName="aspect-[16/9]"
        />
      </motion.div>
    </motion.div>
  );
}

function Impact({ study, extra }: { study: CaseStudy; extra: StatExtra[] }) {
  const track = useRef<HTMLUListElement>(null);
  const reduce = useReducedMotion();

  const rawCards = [
    { label: "Built in", big: study.stats.devTime, dots: 0 },
    { label: "Lines of code", big: study.stats.lines, dots: 0 },
    { label: "Difficulty", big: study.stats.difficultyLabel, dots: study.stats.difficulty ?? 0 },
    { label: "Technologies", big: String(study.tags.length), dots: 0 },
    ...extra.map((e) => ({ label: e.label, big: e.value, dots: 0 })),
  ];

  const cards = rawCards.filter(
    (c) => c.big !== undefined && String(c.big).trim() !== "",
  );
  // Only show the carousel when there is at least one real number to show.
  const hasReal =
    Boolean(study.stats.devTime || study.stats.lines || study.stats.difficultyLabel) ||
    extra.length > 0;
  if (!hasReal) return null;

  const scrollByCard = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const first = el.querySelector("li");
    const step = (first?.getBoundingClientRect().width ?? 300) + 16;
    el.scrollBy({ left: dir * step, behavior: reduce ? "auto" : "smooth" });
  };

  const arrow = "btn btn-icon";

  return (
    <section aria-label="Impact in numbers" className="py-16 md:py-24">
      <Reveal className="flex items-end justify-between gap-4 px-6 md:px-10">
        <h2 className={h2Class}>
          <WordReveal text="Impact in numbers" dotColor={study.accent} />
        </h2>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            aria-label="Previous stat"
            className={arrow}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            aria-label="Next stat"
            className={arrow}
          >
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </Reveal>

      <ul
        ref={track}
        className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 py-6 [scrollbar-width:none] md:px-10 [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((c, i) => (
          <li
            key={`${c.label}-${i}`}
            className="chip flex min-h-[15rem] w-[16rem] shrink-0 snap-start flex-col justify-between rounded-3xl border-2 border-ink bg-ink p-6 text-paper shadow-[5px_5px_0_0_var(--color-signal)] md:min-h-[18rem] md:w-[20rem] md:p-8"
            style={{ "--tilt": `${CARD_TILTS[i % CARD_TILTS.length]}deg` } as CSSProperties}
          >
            <span className="font-mono text-xs uppercase tracking-widest text-signal">
              {c.label}
            </span>
            <div>
              <p
                className={`break-words font-display font-extrabold leading-none tracking-tight ${bigSize(c.big)}`}
              >
                {c.big}
              </p>
              {c.dots > 0 && (
                <div
                  className="mt-4 flex gap-2"
                  role="img"
                  aria-label={`${c.dots} out of 5`}
                >
                  {Array.from({ length: 5 }, (_, d) => (
                    <span
                      key={d}
                      className="h-4 w-4 rounded-full border-2 border-current"
                      style={{ backgroundColor: d < c.dots ? study.accent : "transparent" }}
                    />
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CaseStudyView({
  study,
  index,
  total,
}: {
  study: CaseStudy;
  index: number;
  total: number;
}) {
  const next = CASE_STUDIES[(index + 1) % CASE_STUDIES.length];
  // With only two case studies, Previous and Next would be the same page, so skip Previous.
  const prev =
    CASE_STUDIES.length > 2
      ? CASE_STUDIES[(index - 1 + CASE_STUDIES.length) % CASE_STUDIES.length]
      : undefined;
  const extras: CaseStudyExtras | undefined = CASE_STUDY_EXTRAS[study.id];
  const story = [
    { label: "Problem", text: study.problem },
    { label: "Approach", text: study.approach },
    { label: "Result", text: study.result },
  ];

  const diagram = extras?.diagram ?? [];
  const decisions = extras?.decisions ?? [];
  const reflections = extras?.reflections ?? [];

  const facts = [
    { label: "Built in", value: study.stats.devTime },
    { label: "Lines", value: study.stats.lines },
    { label: "Difficulty", value: study.stats.difficultyLabel },
  ].filter((f) => f.value !== undefined && String(f.value).trim() !== "");

  return (
    <>
      <header className="px-6 pb-12 pt-32 md:px-10 md:pb-16 md:pt-40">
        <Reveal delay={0.45}>
          <Link
            to="/"
            state={{ scrollTo: "work" }}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All work
          </Link>
          <p className={`mt-10 flex items-center gap-2 ${eyebrow}`}>
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full border-2 border-ink"
              style={{ backgroundColor: study.accent }}
            />
            Case study {pad(index + 1)} / {pad(total)}
          </p>
          <h1
            className="mt-3 break-words font-display font-extrabold leading-[0.86] tracking-tight"
            style={
              {
                "--len": longest(study.title) + 1,
                fontSize:
                  "min(15rem, 15vw, calc((100vw - 6rem) / (var(--len) * 0.62)))",
              } as CSSProperties
            }
          >
            {study.title}
            <span style={{ color: study.accent }}>.</span>
          </h1>
          <p className="mt-6 max-w-3xl text-xl md:text-3xl">{study.tagline}</p>

          <div className="mt-10 grid items-start gap-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <ul className="flex flex-wrap gap-2">
                {study.tags.map((t) => (
                  <li
                    key={t}
                    className="rounded-full border-2 border-ink px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors duration-200 hover:bg-signal"
                  >
                    {t}
                  </li>
                ))}
              </ul>

              {(study.demoUrl || study.githubUrl) && (
                <div className="mt-8 flex flex-wrap gap-3">
                  {study.demoUrl && (
                    <a
                      href={study.demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-primary"
                    >
                      Live demo<span aria-hidden="true" className="g-ne">↗</span>
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                  {study.githubUrl && (
                    <a
                      href={study.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={btn}
                    >
                      GitHub<span aria-hidden="true" className="g-ne">↗</span>
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* The three headline numbers on one ruled strip */}
            {facts.length > 0 && (
              <ul
                aria-label="Project at a glance"
                className="grid auto-cols-fr grid-flow-col divide-x-2 divide-ink overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[4px_4px_0_0_var(--color-ink)] md:col-span-5"
              >
                {facts.map((f) => (
                  <li key={f.label} className="min-w-0 px-4 py-3">
                    <span className="block font-mono text-[10px] uppercase tracking-widest opacity-60">
                      {f.label}
                    </span>
                    <span className="mt-1 block truncate font-display text-xl font-extrabold leading-tight md:text-2xl">
                      {f.value}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>
      </header>

      <CoverFrame study={study} />

      <section aria-label="The story" className="px-6 py-16 md:px-10 md:py-28">
        <p className="max-w-4xl font-display text-2xl font-bold leading-snug md:text-4xl">
          {study.summary}
        </p>
        <div className="mt-16 space-y-14 md:mt-24 md:space-y-20">
          {story.filter((s) => s.text.trim() !== "").map((s, i) => (
            <Reveal
              key={s.label}
              className="grid gap-4 border-t-2 border-ink pt-6 md:grid-cols-[14rem_1fr] md:gap-10"
            >
              <div>
                <span
                  aria-hidden="true"
                  className="block select-none font-display text-6xl font-extrabold leading-none md:text-7xl"
                  style={{ WebkitTextStroke: "2px var(--color-ink)", color: "transparent" }}
                >
                  {pad(i + 1)}
                </span>
                <p className={`mt-3 ${eyebrow}`}>{s.label}</p>
              </div>
              <p className="max-w-3xl text-xl leading-snug md:text-2xl">{s.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {diagram.length > 0 && (
        <section aria-label="How it works" className="px-6 pb-16 md:px-10 md:pb-28">
          <Reveal>
            <p className={eyebrow}>Architecture</p>
            <h2 className={`mt-3 ${h2Class}`}>
              <WordReveal text="How it works" dotColor={study.accent} />
            </h2>
            {extras?.diagramCaption && (
              <p className="mt-4 max-w-2xl text-lg leading-snug md:text-xl">
                {extras.diagramCaption}
              </p>
            )}
          </Reveal>
          <div className="mt-12">
            <ArchitectureDiagram stages={diagram} />
          </div>
        </section>
      )}

      {decisions.length > 0 && (
        <section aria-label="Key decisions" className="px-6 pb-16 md:px-10 md:pb-28">
          <Reveal>
            <p className={eyebrow}>Decisions</p>
            <h2 className={`mt-3 ${h2Class}`}>
              <WordReveal text="Key decisions" dotColor={study.accent} />
            </h2>
          </Reveal>
          <div className="mt-10">
            <DecisionCards decisions={decisions} accent={study.accent} />
          </div>
        </section>
      )}

      {study.highlights.length > 0 && (
        <section aria-label="Highlights" className="px-6 pb-16 md:px-10 md:pb-28">
          <Reveal>
            <h2 className={h2Class}>
              <WordReveal text="Highlights" dotColor={study.accent} />
            </h2>
          </Reveal>
          <ol className="mt-10 grid gap-x-12 gap-y-6 md:grid-cols-2">
            {study.highlights.map((h, i) => (
              <li key={h}>
                <Reveal
                  delay={(i % 2) * 0.08}
                  className="flex gap-4 border-t-2 border-ink pt-4"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink font-mono text-xs text-paper">
                    {pad(i + 1)}
                  </span>
                  <p className="text-lg leading-snug md:text-xl">{h}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>
      )}

      {study.screens.length > 0 && (
        <section aria-label="Screenshots" className="px-6 pb-16 md:px-10 md:pb-28">
          <div className="grid items-start gap-8 md:grid-cols-3">
            {study.screens.map((s, i) => (
              <Reveal key={s.caption} delay={i * 0.08}>
                <figure className="transition-transform duration-500 hover:-translate-y-1 hover:-rotate-1">
                  <div className="overflow-hidden rounded-2xl border-2 border-ink shadow-[4px_4px_0_0_var(--color-ink)]">
                    <ImageSlot
                      src={screenSrc(study.id, s, i)}
                      alt={s.caption}
                      accent={study.accent}
                      label="screenshot coming soon"
                      className="block h-auto w-full"
                      placeholderClassName="aspect-[16/10]"
                    />
                  </div>
                  <figcaption className="mt-3 font-mono text-xs leading-relaxed">
                    {s.caption}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <Impact study={study} extra={extras?.extraStats ?? []} />

      {reflections.length > 0 && (
        <section aria-label="What I would do differently" className="px-6 pb-16 md:px-10 md:pb-28">
          <Reveal>
            <h2 className={h2Class}>
              <WordReveal text="What I’d do differently" dotColor={study.accent} />
            </h2>
          </Reveal>
          <ul className="mt-10 max-w-4xl space-y-8">
            {reflections.map((r, i) => (
              <li key={i}>
                <Reveal from={i % 2 ? "right" : "left"}>
                  <p
                    className="border-l-4 pl-5 font-display text-2xl font-bold leading-snug md:text-3xl"
                    style={{ borderColor: study.accent }}
                  >
                    {r}
                  </p>
                </Reveal>
              </li>
            ))}
          </ul>
        </section>
      )}

      {CASE_STUDIES.length > 1 && <ProjectPager prev={prev} next={next} />}
    </>
  );
}

export default function Work() {
  const { id } = useParams();
  const index = CASE_STUDIES.findIndex((c) => c.id === id);
  const study = index >= 0 ? CASE_STUDIES[index] : undefined;
  useSeo(study?.title, study?.summary);

  return (
    <PageTransition>
      <div>
        {study ? (
          <CaseStudyView study={study} index={index} total={CASE_STUDIES.length} />
        ) : (
          <div className="flex min-h-[100svh] flex-col justify-center px-6 md:px-10">
            <h1 className="font-display text-[clamp(3rem,10vw,9rem)] font-extrabold leading-[0.9]">
              Not found
            </h1>
            <Link
              to="/"
              className="mt-8 font-mono text-xs uppercase tracking-widest underline underline-offset-4"
            >
              &larr; Back home
            </Link>
          </div>
        )}
      </div>
    </PageTransition>
  );
}