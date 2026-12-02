import { useCallback, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { motion, useSpring, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { LiftContext } from "../lib/lift";

type Props = {
  children: ReactNode;
  /** Bigger = feels closer: moves more with the cursor and the scroll. */
  depth: number;
  /** Pointer position from -1 to 1 across the viewport. Held at 0 when disabled. */
  mx: MotionValue<number>;
  my: MotionValue<number>;
  /** Hero scroll progress, 0 to 1. Held at 0 when disabled. */
  progress: MotionValue<number>;
  className?: string;
  floatSeconds?: number;
  floatDelay?: number;
};

const spring = { stiffness: 90, damping: 18, mass: 0.6 };

// Highest layer handed out so far. Always above the headline (z-10).
let topZ = 20;

export default function HeroDepth({
  children,
  depth,
  mx,
  my,
  progress,
  className = "",
  floatSeconds = 6,
  floatDelay = 0,
}: Props) {
  const [z, setZ] = useState(20);
  const bringToFront = useCallback(() => {
    topZ += 1;
    setZ(topZ);
  }, []);

  const px = useSpring(
    useTransform(mx, (v) => v * 16 * depth),
    spring,
  );
  const py = useSpring(
    useTransform(my, (v) => v * 16 * depth),
    spring,
  );
  const rot = useSpring(
    useTransform(mx, (v) => v * 4 * depth),
    spring,
  );
  const scroll = useTransform(progress, [0, 1], [0, -150 * depth]);
  const y = useTransform([py, scroll], (values: number[]) => values[0] + values[1]);

  return (
    <motion.div
      className={`absolute ${className}`}
      style={{ x: px, y, rotate: rot, zIndex: z }}
    >
      <LiftContext.Provider value={bringToFront}>
        <div
          className="hero-float"
          style={
            {
              "--float-duration": `${floatSeconds}s`,
              "--float-delay": `${floatDelay}s`,
            } as CSSProperties
          }
        >
          {children}
        </div>
      </LiftContext.Provider>
    </motion.div>
  );
}