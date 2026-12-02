import type { CSSProperties } from "react";

const d = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

const GRID: CSSProperties = {
  backgroundImage: "radial-gradient(rgba(20,17,15,0.14) 1px, transparent 1px)",
  backgroundSize: "14px 14px",
};

const base = "hw relative h-full w-full overflow-hidden bg-paper";

type Props = { live: boolean };

/** A magnifier sweeps over lines of text and lights one up. */
export function UnderstandVisual({ live }: Props) {
  const widths = [78, 92, 60, 86, 70];
  return (
    <div aria-hidden="true" className={base} data-live={live ? "true" : "false"} style={GRID}>
      <div className="absolute inset-x-5 top-1/2 flex -translate-y-1/2 flex-col gap-2.5">
        {widths.map((w, i) => (
          <span
            key={i}
            className="relative block h-2 rounded-full bg-ink/30"
            style={{ width: `${w}%` }}
          >
            {i === 2 && (
              <span className="hw-mark absolute -inset-x-1.5 -inset-y-1 rounded-full bg-signal/70" />
            )}
          </span>
        ))}
      </div>

      <span
        className="hw-lens absolute left-4 top-1/2 block h-12 w-12 rounded-full border-2 border-ink bg-paper/70"
        style={{ transform: "translate(130px, -50%)" }}
      >
        <span className="absolute left-[39px] top-[39px] block h-5 w-[3px] origin-top -rotate-45 rounded-full bg-ink" />
      </span>
    </div>
  );
}

/** A dashed wireframe gets filled in, then the colours arrive. */
export function DesignVisual({ live }: Props) {
  const dashed = "border-2 border-dashed border-ink/50";
  const fill = "hw-in absolute -inset-[2px] border-2 border-ink";
  const swatches = ["bg-ink", "bg-signal", "bg-cobalt", "bg-paper"];

  return (
    <div aria-hidden="true" className={base} data-live={live ? "true" : "false"} style={GRID}>
      <div className="absolute inset-4 flex flex-col gap-2.5">
        <span className={`relative block h-5 rounded-md ${dashed}`}>
          <span className={`${fill} rounded-md bg-ink`} style={d(0.1)} />
        </span>
        <span className={`relative block flex-1 rounded-lg ${dashed}`}>
          <span className={`${fill} grid place-items-center rounded-lg bg-signal/45`} style={d(0.7)}>
            <span className="h-4 w-4 rounded-full border-2 border-ink bg-paper" />
          </span>
        </span>
        <div className="flex gap-2.5">
          <span className={`relative block h-7 flex-1 rounded-md ${dashed}`}>
            <span className={`${fill} rounded-md bg-paper`} style={d(1.3)} />
          </span>
          <span className={`relative block h-7 flex-1 rounded-md ${dashed}`}>
            <span className={`${fill} rounded-md bg-cobalt`} style={d(1.6)} />
          </span>
        </div>
        <div className="flex gap-1.5">
          {swatches.map((c, i) => (
            <span
              key={c}
              className={`hw-in h-4 w-4 rounded-full border-2 border-ink ${c}`}
              style={d(2 + i * 0.2)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Blocks drop in and stack up, then it ships. */
export function BuildVisual({ live }: Props) {
  const bricks = [
    { w: "72%", c: "bg-ink" },
    { w: "58%", c: "bg-cobalt" },
    { w: "64%", c: "bg-signal" },
    { w: "44%", c: "bg-paper" },
  ];

  return (
    <div aria-hidden="true" className={base} data-live={live ? "true" : "false"} style={GRID}>
      <div className="absolute inset-x-0 bottom-4 flex flex-col-reverse items-center gap-[5px]">
        {bricks.map((b, i) => (
          <span
            key={i}
            className={`hw-drop block h-5 rounded-md border-2 border-ink ${b.c}`}
            style={{ width: b.w, ...d(i * 0.55) }}
          />
        ))}
      </div>
      <span
        className="hw-in absolute right-3 top-3 rounded-full border-2 border-ink bg-signal px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase"
        style={d(2.4)}
      >
        Shipped ✓
      </span>
    </div>
  );
}

/** Three quality bars fill up and get ticked off. */
export function RefineVisual({ live }: Props) {
  const rows = ["Speed", "A11y", "Polish"];

  return (
    <div aria-hidden="true" className={base} data-live={live ? "true" : "false"} style={GRID}>
      <div className="absolute inset-x-4 top-1/2 flex -translate-y-1/2 flex-col gap-3.5">
        {rows.map((r, i) => (
          <div key={r} className="flex items-center gap-2">
            <span className="w-11 shrink-0 font-mono text-[9px] uppercase tracking-widest">{r}</span>
            <span className="relative block h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-paper">
              <span className="hw-bar absolute inset-0 origin-left bg-signal" style={d(i * 0.45)} />
            </span>
            <span
              className="hw-in grid h-4 w-4 place-items-center rounded-full border-2 border-ink bg-ink text-[9px] text-paper"
              style={d(1.6 + i * 0.45)}
            >
              ✓
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}