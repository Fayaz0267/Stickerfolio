import { useRef } from "react";
import type { ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { use3dEnabled } from "../lib/scene3d";

/**
 * Spatial scroll: the section arrives pushed back and tilted, swings flat in the middle of the
 * screen, then tips away as it leaves. `strength` scales the effect (1 is the default).
 */
export default function Stage({
  children,
  strength = 1,
}: {
  children: ReactNode;
  strength?: number;
}) {
  const reduce = useReducedMotion();
  const enabled = use3dEnabled();
  const on = enabled && !reduce;

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });

  const rotateX = useTransform(scrollYProgress, [0, 0.22, 0.78, 1], [22 * strength, 0, 0, 12 * strength]);
  const z = useTransform(scrollYProgress, [0, 0.22, 0.78, 1], [-280 * strength, 0, 0, -160 * strength]);
  const opacity = useTransform(scrollYProgress, [0, 0.18, 0.82, 1], [0, 1, 1, 0.35]);

  if (!on) return <div ref={ref}>{children}</div>;

  return (
    <div ref={ref} style={{ perspective: 1200 }}>
      <motion.div style={{ rotateX, z, opacity, transformOrigin: "50% 50%" }}>{children}</motion.div>
    </div>
  );
}