import type { ReactNode, RefObject } from "react";
import { motion, type MotionStyle } from "motion/react";
import { useBringToFront } from "../../lib/lift";

type Props = {
  children: ReactNode;
  constraintsRef: RefObject<HTMLElement | null>;
  canDrag: boolean;
  reduce: boolean;
  rotate?: number;
  delay?: number;
  className?: string;
  style?: MotionStyle;
  /** Decorative stickers are hidden from screen readers. Set false for real content. */
  decorative?: boolean;
};

export default function DraggableSticker({
  children,
  constraintsRef,
  canDrag,
  reduce,
  rotate = 0,
  delay = 0,
  className = "",
  style,
  decorative = true,
}: Props) {
  const bringToFront = useBringToFront();

  return (
    <motion.div
      aria-hidden={decorative ? "true" : undefined}
      data-cursor={canDrag ? "drag" : undefined}
      className={`select-none will-change-transform ${
        canDrag ? "cursor-grab active:cursor-grabbing" : ""
      } ${className}`}
      style={{ ...style, touchAction: canDrag ? "none" : "auto" }}
      initial={
        reduce
          ? { opacity: 0, rotate }
          : { opacity: 0, scale: 0, rotate: rotate - 30 }
      }
      animate={{ opacity: 1, scale: 1, rotate }}
      transition={
        reduce
          ? { duration: 0.3, delay }
          : { type: "spring", stiffness: 220, damping: 14, delay }
      }
      drag={canDrag}
      dragConstraints={constraintsRef}
      dragElastic={0.18}
      dragTransition={{
        power: 0.28,
        timeConstant: 260,
        bounceStiffness: 300,
        bounceDamping: 22,
      }}
      onDragStart={bringToFront}
      whileHover={canDrag ? { scale: 1.06 } : undefined}
      whileDrag={{ scale: 1.12, rotate: rotate + 4 }}
    >
      {children}
    </motion.div>
  );
}