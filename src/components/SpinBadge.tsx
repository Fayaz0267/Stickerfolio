import { HERO_BADGE } from "../content/site";

const R = 44;
const CIRCUMFERENCE = 2 * Math.PI * R;

export default function SpinBadge({ size = 128 }: { size?: number }) {
  if (!HERO_BADGE) return null;
  const unit = `${HERO_BADGE.toUpperCase()} • `;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 120 120"
        className="hero-spin absolute inset-0 h-full w-full"
        focusable="false"
      >
        <defs>
          <path
            id="hero-badge-ring"
            d={`M60,60 m-${R},0 a${R},${R} 0 1,1 ${R * 2},0 a${R},${R} 0 1,1 -${R * 2},0`}
          />
        </defs>
        <circle
          cx="60"
          cy="60"
          r="56"
          fill="var(--color-paper)"
          stroke="var(--color-ink)"
          strokeWidth="3"
        />
        <text
          fill="var(--color-ink)"
          fontSize="11"
          fontWeight="700"
          className="font-mono"
        >
          <textPath
            href="#hero-badge-ring"
            textLength={CIRCUMFERENCE - 2}
            lengthAdjust="spacing"
          >
            {unit}
            {unit}
          </textPath>
        </text>
      </svg>

      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 h-full w-full"
        focusable="false"
      >
        <circle
          cx="60"
          cy="60"
          r="24"
          fill="var(--color-signal)"
          stroke="var(--color-ink)"
          strokeWidth="3"
        />
        <path
          d="M60 49 v22 M50 61 l10 10 l10 -10"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}