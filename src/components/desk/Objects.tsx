type Props = { className?: string };

const svgProps = {
  "aria-hidden": true,
  focusable: false,
  style: { overflow: "visible" },
} as const;

export function Mug({ className = "" }: Props) {
  return (
    <svg viewBox="0 0 84 100" className={className} {...svgProps}>
      <g fill="none" stroke="var(--color-ink)" strokeWidth="3.5" strokeLinecap="round">
        <path className="steam" d="M26 30 q-7 -8 0 -15 q7 -8 0 -16" />
        <path className="steam steam-2" d="M40 28 q-7 -8 0 -15 q7 -8 0 -16" />
        <path className="steam steam-3" d="M54 30 q-7 -8 0 -15 q7 -8 0 -16" />
      </g>
      <path
        d="M62 52 h6 a11 11 0 0 1 0 24 h-6"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect
        x="10"
        y="42"
        width="54"
        height="52"
        rx="10"
        fill="var(--color-paper)"
        stroke="var(--color-ink)"
        strokeWidth="3.5"
      />
      <rect
        x="10"
        y="60"
        width="54"
        height="14"
        fill="var(--color-cobalt)"
        stroke="var(--color-ink)"
        strokeWidth="3.5"
      />
    </svg>
  );
}

export function Plant({ className = "" }: Props) {
  return (
    <svg viewBox="0 0 90 130" className={className} {...svgProps}>
      <g fill="var(--color-ink)">
        <ellipse cx="45" cy="52" rx="9" ry="32" />
        <ellipse cx="45" cy="52" rx="9" ry="30" transform="rotate(-38 45 84)" />
        <ellipse cx="45" cy="52" rx="9" ry="30" transform="rotate(38 45 84)" />
        <ellipse cx="45" cy="60" rx="8" ry="24" transform="rotate(-68 45 84)" />
        <ellipse cx="45" cy="60" rx="8" ry="24" transform="rotate(68 45 84)" />
      </g>
      <path
        d="M20 84 h50 l-7 44 h-36 z"
        fill="var(--color-cobalt)"
        stroke="var(--color-ink)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <rect
        x="16"
        y="78"
        width="58"
        height="12"
        rx="4"
        fill="var(--color-paper)"
        stroke="var(--color-ink)"
        strokeWidth="3.5"
      />
    </svg>
  );
}

export function Books({ className = "" }: Props) {
  return (
    <svg viewBox="0 0 130 66" className={className} {...svgProps}>
      <rect
        x="4"
        y="44"
        width="122"
        height="20"
        rx="3"
        fill="var(--color-ink)"
        stroke="var(--color-paper)"
        strokeWidth="3"
      />
      <rect
        x="14"
        y="24"
        width="100"
        height="20"
        rx="3"
        fill="var(--color-cobalt)"
        stroke="var(--color-ink)"
        strokeWidth="3.5"
      />
      <rect
        x="24"
        y="4"
        width="84"
        height="20"
        rx="3"
        fill="var(--color-paper)"
        stroke="var(--color-ink)"
        strokeWidth="3.5"
      />
      <path
        d="M34 14 h28 M24 34 h22"
        stroke="var(--color-ink)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}