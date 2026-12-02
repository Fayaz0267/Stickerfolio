import { motion, useReducedMotion } from "motion/react";

type Props = { count: number; active: number; onNext: () => void };

const SPAN = 280;

export default function Dial({ count, active, onNext }: Props) {
  const reduce = useReducedMotion();
  if (count < 2) return null;

  const angleFor = (i: number) => -SPAN / 2 + (SPAN * i) / (count - 1);

  return (
    <button
      type="button"
      onClick={onNext}
      aria-label="Next channel"
      data-cursor="tune"
      className="relative grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center rounded-full"
    >
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`absolute left-1/2 top-1/2 -ml-[3px] -mt-[3px] block h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
            i === active ? "bg-signal" : "bg-ink/35"
          }`}
          style={{ transform: `rotate(${angleFor(i)}deg) translateY(-34px)` }}
        />
      ))}

      <motion.span
        aria-hidden="true"
        className="relative grid h-12 w-12 place-items-center rounded-full border-2 border-ink bg-paper shadow-[3px_3px_0_0_var(--color-ink)]"
        animate={{ rotate: angleFor(active) }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 170, damping: 11 }}
      >
        <span className="absolute top-1 h-3 w-[3px] rounded-full bg-ink" />
        <span className="h-3 w-3 rounded-full border-2 border-ink bg-signal" />
      </motion.span>
    </button>
  );
}