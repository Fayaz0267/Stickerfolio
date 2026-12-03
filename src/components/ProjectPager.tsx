import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { CaseStudy } from "../content/site";

/*
  Previous / next project, one palette.
  Each half fills with ink on hover (paper text, orange arrow), shows a one-line tagline under the
  title, and carries the project's own colour as a small dot. Layout and sizing are unchanged.
*/

const longest = (s: string) => Math.max(...s.split(" ").map((w) => w.length));

// Size the title by its longest word so it always fits its half of the screen.
const sizeVars = (title: string) =>
  ({
    "--len": longest(title),
    "--t-sm": "min(4rem, calc((100vw - 8rem) / (var(--len) * 0.62 + 0.75)))",
    "--t-md": "min(6.5rem, calc((50vw - 8rem) / (var(--len) * 0.62 + 0.75)))",
  }) as CSSProperties;

const titleClass =
  "mt-4 flex items-center gap-4 font-display text-[length:var(--t-sm)] font-extrabold leading-[0.9] tracking-tight md:text-[length:var(--t-md)]";
const arrowClass =
  "h-[0.7em] w-[0.7em] shrink-0 transition-[transform,color] duration-500 group-hover:text-signal";
const cell =
  "group block px-6 py-12 transition-colors duration-300 hover:bg-ink hover:text-paper focus-visible:bg-ink focus-visible:text-paper md:px-10 md:py-20";

function Label({ children, accent }: { children: string; accent: string }) {
  return (
    <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest md:group-[.right]:justify-end">
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 rounded-full border-2 border-current"
        style={{ backgroundColor: accent }}
      />
      {children}
    </span>
  );
}

type Props = { prev?: CaseStudy; next: CaseStudy };

export default function ProjectPager({ prev, next }: Props) {
  return (
    <nav aria-label="More case studies" className="mt-8 grid border-t-2 border-ink md:grid-cols-2">
      {prev && (
        <Link
          to={`/work/${prev.id}`}
          className={`${cell} border-b-2 border-ink md:border-b-0 md:border-r-2`}
        >
          <Label accent={prev.accent}>Previous project</Label>
          <span className={titleClass} style={sizeVars(prev.title)}>
            <ArrowLeft
              className={`${arrowClass} group-hover:-translate-x-3`}
              aria-hidden="true"
            />
            {prev.title}
          </span>
          {prev.tagline && (
            <span className="mt-4 block max-w-md text-base leading-snug opacity-70 md:text-lg">
              {prev.tagline}
            </span>
          )}
        </Link>
      )}

      <Link
        to={`/work/${next.id}`}
        className={`${cell} ${prev ? "right md:text-right" : "md:col-span-2"}`}
      >
        <Label accent={next.accent}>Next project</Label>
        <span
          className={`${titleClass} ${prev ? "md:justify-end" : "justify-between"}`}
          style={sizeVars(next.title)}
        >
          {next.title}
          <ArrowRight
            className={`${arrowClass} group-hover:translate-x-3`}
            aria-hidden="false"
          />
        </span>
        {next.tagline && (
          <span
            className={`mt-4 block max-w-md text-base leading-snug opacity-70 md:text-lg ${
              prev ? "md:ml-auto" : ""
            }`}
          >
            {next.tagline}
          </span>
        )}
      </Link>
    </nav>
  );
}