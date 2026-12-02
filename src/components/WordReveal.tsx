import { Fragment, useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";

type Props = {
  text: string;
  /** Adds the orange full stop. */
  dot?: boolean;
  /** Overrides the full stop's colour (used by case study accents). */
  dotColor?: string;
};

export default function WordReveal({ text, dot = true, dotColor }: Props) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  // Watch the outer span: a word sitting inside its own mask is clipped, so it can't be observed.
  const inView = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });

  const words = text.split(" ");
  const dotNode = dot ? (
    <span className={dotColor ? undefined : "text-signal"} style={dotColor ? { color: dotColor } : undefined}>
      .
    </span>
  ) : null;

  if (reduce) {
    return (
      <>
        {text}
        {dotNode}
      </>
    );
  }

  return (
    <>
      <span className="sr-only">
        {text}
        {dot ? "." : ""}
      </span>
      <span ref={ref} aria-hidden="true">
        {words.map((w, i) => {
          const last = i === words.length - 1;
          return (
            <Fragment key={i}>
              <span className="-mb-[0.3em] inline-block overflow-hidden pb-[0.3em] align-bottom">
                <motion.span
                  className="inline-block"
                  initial={{ y: "150%" }}
                  animate={{ y: inView ? "0%" : "150%" }}
                  transition={{ type: "spring", stiffness: 110, damping: 18, delay: i * 0.07 }}
                >
                  {w}
                  {last && dotNode}
                </motion.span>
              </span>
              {!last && " "}
            </Fragment>
          );
        })}
      </span>
    </>
  );
}