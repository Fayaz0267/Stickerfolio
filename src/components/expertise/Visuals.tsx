import type { CSSProperties } from "react";

const d = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

const GRID: CSSProperties = {
  backgroundImage: "radial-gradient(rgba(20,17,15,0.14) 1px, transparent 1px)",
  backgroundSize: "14px 14px",
};

type Props = { live: boolean };

/** An app window that builds itself, then gets "clicked". */
export function UiVisual({ live }: Props) {
  return (
    <div
      aria-hidden="true"
      className="xp relative h-full w-full bg-paper"
      data-live={live ? "true" : "false"}
      style={GRID}
    >
      <div className="absolute inset-x-5 bottom-0 top-4 overflow-hidden rounded-t-xl border-2 border-b-0 border-ink bg-paper lg:inset-x-4 xl:inset-x-6">
        <div className="flex items-center gap-1.5 border-b-2 border-ink px-3 py-1.5">
          <span className="h-2 w-2 rounded-full bg-signal" />
          <span className="h-2 w-2 rounded-full bg-ink/40" />
          <span className="h-2 w-2 rounded-full bg-cobalt" />
        </div>

        <div className="p-3">
          <span className="xp-grow block h-2.5 w-1/2 rounded-full bg-ink" style={d(0.1)} />
          <span
            className="xp-pop mt-1.5 flex h-10 items-center justify-center rounded-lg border-2 border-ink bg-signal/40"
            style={d(0.25)}
          >
            <span className="h-4 w-4 rounded-full border-2 border-ink bg-paper" />
          </span>

          <div className="mt-1.5 flex items-end justify-between gap-3">
            <div className="flex flex-1 flex-col gap-1.5">
              <span className="xp-grow block h-2 w-full rounded-full bg-ink/35" style={d(0.4)} />
              <span className="xp-grow block h-2 w-2/3 rounded-full bg-ink/35" style={d(0.5)} />
            </div>
            <span className="xp-btn rounded-full border-2 border-ink bg-signal px-3 py-1 font-mono text-[10px] font-bold uppercase">
              Save
            </span>
          </div>
        </div>
      </div>

      <span className="xp-cursor pointer-events-none absolute inset-0">
        <svg
          width="18"
          height="22"
          viewBox="0 0 24 30"
          className="xp-click absolute"
          style={{ right: "12%", bottom: "2%" }}
        >
          <path
            d="M1 1 L1 23 L7 17.5 L11 27 L16 25 L12 16 L20 16 Z"
            fill="var(--color-ink)"
            stroke="var(--color-paper)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      <span className="xp-toast absolute right-3 top-2 rounded-full bg-ink px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-paper">
        Saved ✓
      </span>
    </div>
  );
}

function Track({ req, res }: { req: string; res: string }) {
  return (
    <span className="relative mx-1 block h-0 flex-1">
      <span className="absolute left-0 right-0 top-0 border-t-2 border-dashed border-ink/40" />
      <span className={`xp-pk xp-r ${req}`} />
      <span className={`xp-pk xp-l ${res}`} />
    </span>
  );
}

const box =
  "relative grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-ink bg-paper shadow-[3px_3px_0_0_var(--color-ink)] lg:h-14 lg:w-14";
const label =
  "absolute -bottom-5 left-1/2 -translate-x-1/2 font-mono text-[9px] uppercase tracking-widest";

/** A request travelling browser -> API -> database and back. */
export function StackVisual({ live }: Props) {
  return (
    <div
      aria-hidden="true"
      className="xp relative flex h-full w-full items-center justify-between bg-paper px-4 lg:px-6"
      data-live={live ? "true" : "false"}
      style={GRID}
    >
      <span className={`${box} xp-pulse-web`}>
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
          <path d="M2.5 9h19" />
        </svg>
        <span className={label}>Browser</span>
        <span className="xp-tick absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full border-2 border-ink bg-signal text-[10px] font-bold">
          ✓
        </span>
      </span>

      <Track req="xp-req1" res="xp-res1" />

      <span className={`${box} xp-pulse-api`}>
        <span className="font-mono text-xs font-bold">API</span>
        <span className={label}>Server</span>
      </span>

      <Track req="xp-req2" res="xp-res2" />

      <span className={`${box} xp-pulse-db`}>
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <ellipse cx="12" cy="6" rx="7" ry="3" />
          <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
          <path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
        </svg>
        <span className={label}>Database</span>
      </span>
    </div>
  );
}

/** A terminal "typing" an agent payment through policy checks. */
export function AiVisual({ live }: Props) {
  const lines = [
    { n: 1, node: <><span className="text-signal">$</span> agent.pay(12.50 USDC)</> },
    { n: 2, node: <><span className="text-signal">✓</span> per-transaction max</> },
    { n: 3, node: <><span className="text-signal">✓</span> daily limit</> },
    { n: 4, node: <><span className="text-signal">✓</span> AI policy review</> },
  ];

  return (
    <div
      aria-hidden="true"
      className="xp relative h-full w-full bg-ink font-mono text-[11px] leading-[1.75] text-paper md:text-xs"
      data-live={live ? "true" : "false"}
    >
      <div className="absolute inset-0 p-4 md:p-5">
        {lines.map((l) => (
          <span key={l.n} className="xp-life relative block overflow-hidden whitespace-nowrap">
            {l.node}
            <span className={`xp-cover xp-c${l.n}`} />
          </span>
        ))}
      </div>

      <span className="xp-stamp absolute bottom-3 right-4 rounded-md border-2 border-signal px-2 py-1 font-display text-sm font-extrabold uppercase tracking-wide text-signal">
        Approved
      </span>
    </div>
  );
}