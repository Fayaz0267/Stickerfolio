import { TV_TICKER } from "../../content/site";

export default function Ticker() {
  if (TV_TICKER.length === 0) return null;
  const line = `${TV_TICKER.join("  •  ")}  •  `;

  return (
    <div
      aria-hidden="true"
      className="tv-ticker shrink-0 overflow-hidden border-t-2 border-paper/30 bg-ink py-1.5 font-mono text-[10px] uppercase tracking-widest"
    >
      <div className="tv-ticker-track flex w-max">
        <span className="shrink-0 whitespace-pre">{line}</span>
        <span className="shrink-0 whitespace-pre">{line}</span>
        <span className="shrink-0 whitespace-pre">{line}</span>
        <span className="shrink-0 whitespace-pre">{line}</span>
      </div>
    </div>
  );
}