import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { PHOTO_LINES, SITE } from "../content/site";
import { useBringToFront } from "../lib/lift";
import { PhotoSticker } from "./stickers/shapes";

const SHOW_MS = 4200;

export default function PhotoBubble({ src }: { src: string }) {
  const reduce = useReducedMotion();
  const bringToFront = useBringToFront();
  const [index, setIndex] = useState(-1); // -1 = closed
  const timer = useRef<number | undefined>(undefined);
  const count = PHOTO_LINES.length;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const photo = <PhotoSticker src={src} alt={`Portrait of ${SITE.name}`} />;
  if (count === 0) return photo;

  const next = () => {
    bringToFront();
    window.clearTimeout(timer.current);
    setIndex((i) => (i + 1) % count);
    timer.current = window.setTimeout(() => setIndex(-1), SHOW_MS);
  };

  const open = index >= 0;

  return (
    <div className="relative">
      <motion.button
        type="button"
        data-cursor="say hi"
        aria-label={`Say hi to ${SITE.name}`}
        onTap={next}
        whileTap={reduce ? undefined : { scale: 0.96 }}
        className="block rounded-full"
      >
        {photo}
      </motion.button>

      {/* Announced to screen readers; the visual bubble below is decorative. */}
      <span role="status" className="sr-only">
        {open ? PHOTO_LINES[index] : ""}
      </span>

      <AnimatePresence>
        {open && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-full z-10 mt-3 w-56 md:w-64"
            style={{ transformOrigin: "85% 0%" }}
            initial={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.4, y: -12, rotate: -3 }
            }
            animate={{ opacity: 1, scale: 1, y: 0, rotate: reduce ? 0 : -1.5 }}
            exit={{ opacity: 0, scale: reduce ? 1 : 0.85, transition: { duration: 0.15 } }}
            transition={
              reduce
                ? { duration: 0.2 }
                : { type: "spring", stiffness: 320, damping: 16 }
            }
          >
            <div className="relative rounded-2xl border-2 border-ink bg-paper px-4 py-3 shadow-[4px_4px_0_0_var(--color-ink)]">
              <span className="absolute -top-[9px] right-10 block h-4 w-4 rotate-45 border-l-2 border-t-2 border-ink bg-paper" />
              <motion.p
                key={index}
                className="font-display text-lg font-bold leading-snug md:text-xl"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
              >
                {PHOTO_LINES[index]}
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}