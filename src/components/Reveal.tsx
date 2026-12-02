import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

type From = "up" | "left" | "right" | "scale";

type Props = {
  children: ReactNode;
  delay?: number;
  className?: string;
  from?: From;
};

const initialFor = (from: From, reduce: boolean) => {
  if (reduce) return { opacity: 0 };
  switch (from) {
    case "left":
      return { opacity: 0, x: -60 };
    case "right":
      return { opacity: 0, x: 60 };
    case "scale":
      return { opacity: 0, scale: 0.9, y: 30 };
    default:
      return { opacity: 0, y: 50 };
  }
};

export default function Reveal({ children, delay = 0, className = "", from = "up" }: Props) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={initialFor(from, !!reduce)}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "-8% 0px" }}
      transition={
        reduce
          ? { duration: 0.3, delay }
          : { type: "spring", stiffness: 80, damping: 20, delay }
      }
    >
      {children}
    </motion.div>
  );
}