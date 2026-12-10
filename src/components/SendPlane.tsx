import { motion } from "motion/react";

/**
 * Plays AFTER the message has been sent successfully, so it is a reward and
 * never a gate. A paper plane arcs over a "spam filter" cloud into the inbox.
 *
 * Usage in the form: `{status === "sent" && <SendPlane reduce={reduce} />}`
 */
export default function SendPlane({ reduce, score }: { reduce: boolean; score?: number }) {
  return (
    <div role="status" className="flex flex-col gap-3">
      <div
        aria-hidden="true"
        className="relative h-28 overflow-hidden rounded-xl border-2 border-paper/40"
      >
        {/* Spam filter cloud */}
        <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border-2 border-dashed border-signal px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-signal">
          Spam filter
        </div>

        {/* Inbox */}
        <div className="absolute bottom-3 right-3 grid h-10 w-14 place-items-center rounded-md border-2 border-paper bg-paper font-mono text-[10px] font-bold uppercase text-ink shadow-[3px_3px_0_0_var(--color-signal)]">
          Inbox
        </div>

        {/* Plane */}
        <motion.svg
          viewBox="0 0 32 32"
          className="absolute h-8 w-8"
          initial={reduce ? { left: "78%", top: "62%", rotate: 20 } : { left: "4%", top: "70%", rotate: -20 }}
          animate={
            reduce
              ? { left: "78%", top: "62%", rotate: 20 }
              : {
                  left: ["4%", "30%", "52%", "78%"],
                  top: ["70%", "32%", "50%", "62%"],
                  rotate: [-20, -35, 10, 20],
                }
          }
          transition={{ duration: reduce ? 0 : 1.6, ease: "easeInOut" }}
        >
          <path d="M2 14 30 2 22 30 15 19Z" fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />
          <path d="M15 19 30 2" stroke="var(--color-signal)" strokeWidth="2" />
        </motion.svg>
      </div>

      <p className="font-display text-xl font-extrabold md:text-2xl">Delivered. Straight to the inbox.</p>
      {typeof score === "number" && (
        <p className="font-mono text-xs uppercase tracking-widest text-paper/70">
          Your game score came along for the ride: {score}
        </p>
      )}
    </div>
  );
}