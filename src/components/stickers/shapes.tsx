import type { CSSProperties, ReactElement, ReactNode } from "react";
import ImageSlot from "../ImageSlot";

type SizeProps = { size?: number };

const INK = "var(--color-ink)";
const PAPER = "var(--color-paper)";

const svgStyle: CSSProperties = {
  filter: "url(#sticker-rough)",
  overflow: "visible",
};

function burst(points: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

type DieCutProps = {
  size: number;
  fill: string;
  shape: (style: CSSProperties) => ReactElement;
  children?: ReactNode;
};

// Three stacked layers of the same shape: ink outline, paper border, coloured fill.
function DieCut({ size, fill, shape, children }: DieCutProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      style={svgStyle}
    >
      {shape({ fill: "none", stroke: INK, strokeWidth: 9, strokeLinejoin: "round" })}
      {shape({ fill: "none", stroke: PAPER, strokeWidth: 6, strokeLinejoin: "round" })}
      {shape({ fill, stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round" })}
      {children}
    </svg>
  );
}

const STAR = burst(10, 44, 32);
const SPARK = burst(8, 44, 15);

export function StarSticker({ size = 120 }: SizeProps) {
  return (
    <DieCut
      size={size}
      fill="var(--color-signal)"
      shape={(s) => <polygon points={STAR} style={s} />}
    >
      <circle cx="50" cy="50" r="12" style={{ fill: PAPER, stroke: INK, strokeWidth: 1.6 }} />
    </DieCut>
  );
}

export function SparkSticker({ size = 110 }: SizeProps) {
  return (
    <DieCut
      size={size}
      fill={INK}
      shape={(s) => <polygon points={SPARK} style={s} />}
    />
  );
}

export function FaceSticker({ size = 120 }: SizeProps) {
  return (
    <DieCut
      size={size}
      fill="var(--color-cobalt)"
      shape={(s) => <circle cx="50" cy="50" r="40" style={s} />}
    >
      <ellipse cx="37" cy="44" rx="4.5" ry="6.5" style={{ fill: PAPER }} />
      <ellipse cx="63" cy="44" rx="4.5" ry="6.5" style={{ fill: PAPER }} />
      <path
        d="M33 62 Q50 78 67 62"
        style={{ fill: "none", stroke: PAPER, strokeWidth: 3.5, strokeLinecap: "round" }}
      />
    </DieCut>
  );
}

const TONES = {
  paper: "bg-paper text-ink",
  signal: "bg-signal text-ink",
  cobalt: "bg-cobalt text-paper",
} as const;

export function PillSticker({
  children,
  tone = "paper",
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  return (
    <span
      className={`block whitespace-nowrap rounded-full border-2 border-ink px-4 py-2 font-mono text-xs uppercase tracking-widest shadow-[3px_3px_0_0_var(--color-ink)] ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function PhotoSticker({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="h-36 w-36 rounded-full border-2 border-ink bg-paper p-2 shadow-[4px_4px_0_0_var(--color-ink)] md:h-52 md:w-52">
      <ImageSlot
        src={src}
        alt={alt}
        label="your photo"
        className="h-full w-full rounded-full border-2 border-ink object-cover"
      />
    </div>
  );
}