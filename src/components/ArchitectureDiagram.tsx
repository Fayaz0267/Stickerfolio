import { ArrowRight } from "lucide-react";
import type { DiagramStage } from "../content/site";
import Reveal from "./Reveal";

/*
  Architecture diagram, one palette.
  The data can still ask for "cobalt" (site.ts is unchanged), but it now draws as a paper box with a
  dashed edge, so the four tones stay distinct without bringing blue back. The arrows between
  stages are orange, which makes the flow easy to follow.
*/
const TONES = {
  paper: "bg-paper text-ink",
  signal: "bg-signal text-ink",
  ink: "bg-ink text-paper",
  cobalt: "bg-paper text-ink border-dashed",
} as const;

const pad = (n: number) => String(n).padStart(2, "0");

export default function ArchitectureDiagram({ stages }: { stages: DiagramStage[] }) {
  if (stages.length === 0) return null;

  return (
    <ol className="grid gap-12 lg:auto-cols-fr lg:grid-flow-col">
      {stages.map((stage, i) => (
        <li key={stage.title} className="flex">
          <Reveal delay={i * 0.12} className="relative flex w-full flex-col gap-3">
            <p className="flex items-center gap-2 border-b-2 border-dashed border-ink/30 pb-2 font-mono text-xs uppercase tracking-widest">
              <span className="grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1.5 text-[10px] text-paper">
                {pad(i + 1)}
              </span>
              {stage.title}
            </p>

            {stage.nodes.map((n) => (
              <div
                key={n.label}
                className={`flex-1 rounded-2xl border-2 border-ink p-4 shadow-[4px_4px_0_0_var(--color-ink)] transition-transform duration-300 hover:-translate-y-0.5 ${
                  TONES[n.tone ?? "paper"]
                }`}
              >
                <p className="break-words font-display text-xl font-extrabold leading-tight md:text-2xl">
                  {n.label}
                </p>
                {n.note && (
                  <p className="mt-1 break-words text-sm leading-snug opacity-90 md:text-base">
                    {n.note}
                  </p>
                )}
              </div>
            ))}

            {i < stages.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute -bottom-10 left-1/2 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-full border-2 border-ink bg-signal text-ink shadow-[2px_2px_0_0_var(--color-ink)] lg:-right-10 lg:bottom-auto lg:left-auto lg:top-1/2 lg:-translate-y-1/2 lg:translate-x-0"
              >
                <ArrowRight className="h-4 w-4 rotate-90 lg:rotate-0" />
              </span>
            )}
          </Reveal>
        </li>
      ))}
    </ol>
  );
}