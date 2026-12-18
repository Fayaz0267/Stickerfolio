import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import PageTransition from "../components/PageTransition";
import Roll from "../components/Roll";
import { FaceSticker, SparkSticker, StarSticker } from "../components/stickers/shapes";
import { CASE_STUDIES } from "../content/site";
import { openPalette, shortcutHint } from "../lib/palette";
import { useSeo } from "../lib/useSeo";

const primary =
  "btn btn-primary btn-lg";
const secondary =
  "btn btn-lg";

const float = (seconds: number, delay: number) =>
  ({
    "--float-duration": `${seconds}s`,
    "--float-delay": `${delay}s`,
  }) as CSSProperties;

export default function NotFound() {
  useSeo("Page not found");

  return (
    <PageTransition>
      <div className="relative flex min-h-[100svh] flex-col justify-center overflow-hidden px-6 py-32 md:px-10">
        {/* Decorative stickers */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[8%] top-[16%] hidden rotate-12 md:block"
        >
          <div className="hero-float" style={float(6, 0)}>
            <StarSticker size={150} />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[22%] top-[52%] hidden -rotate-12 md:block"
        >
          <div className="hero-float" style={float(7, 0.8)}>
            <FaceSticker size={110} />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[6%] top-[62%] hidden rotate-6 md:block"
        >
          <div className="hero-float" style={float(5.5, 1.5)}>
            <SparkSticker size={90} />
          </div>
        </div>

        <p className="relative font-mono text-xs uppercase tracking-widest text-cobalt">
          Error 404
        </p>
        <h1 className="relative font-display text-[clamp(7rem,30vw,26rem)] font-extrabold leading-[0.82] tracking-tight">
          404<span className="text-signal">.</span>
        </h1>
        <p className="relative mt-6 max-w-xl text-xl md:text-2xl">
          This page doesn’t exist, or it moved. Nothing is broken on your side.
        </p>

        <div className="relative mt-10 flex flex-wrap gap-3">
          <Link to="/" className={primary}>
            <Roll>Back home</Roll><span aria-hidden="true">→</span>
          </Link>
          <button type="button" onClick={openPalette} className={secondary}>
            Search the site <span className="opacity-60">{shortcutHint}</span>
          </button>
        </div>

        {CASE_STUDIES.length > 0 && (
          <div className="relative mt-12">
            <p className="font-mono text-xs uppercase tracking-widest">Or jump to a case study</p>
            <ul className="mt-3 flex flex-wrap gap-3">
              {CASE_STUDIES.map((c) => (
                <li key={c.id}>
                  <Link to={`/work/${c.id}`} className={secondary}>
                    {c.title}<span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
