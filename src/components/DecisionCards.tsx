import type { Decision } from "../content/site";
import Reveal from "./Reveal";

/*
  Decision cards, one palette.
  Paper cards with ink outlines, a plain numbered badge (the project's colour is a small dot beside
  it) and the trade-off on its own tinted strip with an orange label.
*/

const pad = (n: number) => String(n).padStart(2, "0");

export default function DecisionCards({
  decisions,
  accent,
}: {
  decisions: Decision[];
  accent: string;
}) {
  if (decisions.length === 0) return null;

  return (
    <ol className="grid gap-6 md:grid-cols-2">
      {decisions.map((d, i) => (
        <li key={d.title} className="flex">
          <Reveal delay={(i % 2) * 0.08} className="flex w-full">
            <article className="flex w-full flex-col rounded-3xl border-2 border-ink bg-paper p-6 shadow-[5px_5px_0_0_var(--color-ink)] transition-transform duration-300 hover:-translate-y-1 md:p-8">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-ink font-mono text-xs text-paper">
                  {pad(i + 1)}
                </span>
                <span
                  aria-hidden="true"
                  className="h-3 w-3 rounded-full border-2 border-ink"
                  style={{ backgroundColor: accent }}
                />
              </div>
              <h3 className="mt-5 font-display text-2xl font-extrabold leading-tight tracking-tight md:text-3xl">
                {d.title}
              </h3>
              <p className="mt-3 text-base leading-snug md:text-lg">{d.text}</p>
              {d.tradeoff && (
                <div className="mt-auto pt-5">
                  <p className="rounded-2xl border-2 border-dashed border-ink bg-ink/5 px-4 py-3 text-sm leading-snug md:text-base">
                    <span className="mr-1 rounded-full bg-signal px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest">
                      Trade-off
                    </span>{" "}
                    {d.tradeoff}
                  </p>
                </div>
              )}
            </article>
          </Reveal>
        </li>
      ))}
    </ol>
  );
}