import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { animate, usePresence, useReducedMotion } from "motion/react";
import { ScrollTrigger } from "../lib/gsap";
import { getLenis } from "../lib/lenis";

/*
  How it works
  ------------
  A field of overlapping bubbles in the site's colours pops up from the bottom of the screen
  until everything is covered. A name sticker pops in the middle. While the screen is covered,
  the old page is removed and the new one is put in place. Then the bubbles burst, bottom first,
  and the new page settles into view. No page is ever rotated or scaled, so nothing looks warped.

  Expects AnimatePresence to keep the old page mounted while the new one mounts
  (mode="popLayout" or "sync"), the same as before.
*/

/* ---------- Tuning (seconds) ---------- */

const SPREAD_IN = 0.4; // how long the wave of bubbles takes to start popping up
const JITTER_IN = 0.1; // extra random delay per bubble, so it feels organic
const POP_IN = 0.42; // one bubble growing
const HOLD = 0.6; // everything covered, the name sits there so it can be read
const SPREAD_OUT = 0.4; // how long the wave of bursts takes to start
const JITTER_OUT = 0.1;
const POP_OUT = 0.38; // one bubble bursting
const RISE = 1.0; // the new page settles upward
const RISE_PX = 56;

// Bubble colours: the site's own, plus a lighter and a darker orange so they mix rather than clash.
// Repeat a colour to make it more common.
const PALETTE = [
  "var(--color-ink)",
  "var(--color-ink)",
  "var(--color-signal)",
  "var(--color-signal)",
  "var(--color-signal)",
  "var(--color-paper)",
  "var(--color-paper)",
  "color-mix(in srgb, var(--color-signal) 45%, var(--color-paper))",
  "color-mix(in srgb, var(--color-signal) 70%, var(--color-ink))",
];

const easeOut: [number, number, number, number] = [0.22, 1, 0.36, 1];
const easeIn: [number, number, number, number] = [0.64, 0, 0.78, 0];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const outExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
// Grows past full size and settles back: the "pop".
const outBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

// The first page on load needs no transition: the intro screen handles that.
let firstPage = true;

/* ---------- Direction ---------- */

// Back and forward buttons mirror the wave. The router's navigation type can't be trusted
// inside <Routes location={...}> (it reports POP there), so listen for popstate instead.
let poppedAt = -Infinity;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    poppedAt = performance.now();
  });
}

function labelFor(pathname: string) {
  const seg = pathname.split("/").filter(Boolean).pop();
  if (!seg) return "Home";
  let s = seg;
  try {
    s = decodeURIComponent(seg);
  } catch {
    /* keep the raw segment */
  }
  return s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ---------- The bubbles ---------- */

type Run = { covered: Promise<void>; cancel: () => void };
let run: Run | null = null;

// Lets the nav slide out of the way for the whole transition and come back at the end.
const announce = (active: boolean) =>
  window.dispatchEvent(new CustomEvent("page-transition", { detail: { active } }));

type Bubble = { el: HTMLElement; inAt: number; outAt: number; scale: number; opacity: number };

function buildVeil(label: string, dir: 1 | -1) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  // Cell size. Each bubble is at least as wide as a cell, so the screen is always fully covered.
  const s = Math.max(110, Math.min(180, W / 8));
  const cols = Math.ceil(W / s) + 2;
  const rows = Math.ceil(H / s) + 2;

  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  // Above the nav (z-50) so the bubbles cover it too. It also stops clicks reaching the page underneath.
  root.style.cssText = "position:fixed;inset:0;z-index:60;overflow:hidden;pointer-events:auto;";

  const specs: { cx: number; cy: number; r: number; color: string; wave: number }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cx = (col - 0.5) * s + (Math.random() - 0.5) * 0.3 * s;
      const cy = (row - 0.5) * s + (Math.random() - 0.5) * 0.3 * s;
      const r = s * (0.95 + Math.random() * 0.55);
      const ny = clamp01(1 - cy / H); // bottom pops first
      const nx = clamp01(dir > 0 ? cx / W : 1 - cx / W); // left to right, or the other way going back
      specs.push({
        cx,
        cy,
        r,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        wave: clamp01(0.65 * ny + 0.35 * nx),
      });
    }
  }
  // Shuffle the stacking order so the colours mix instead of forming rows.
  for (let i = specs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [specs[i], specs[j]] = [specs[j], specs[i]];
  }

  const bubbles: Bubble[] = specs.map((b) => {
    const el = document.createElement("div");
    el.style.cssText =
      `position:absolute;left:${b.cx - b.r}px;top:${b.cy - b.r}px;width:${b.r * 2}px;height:${b.r * 2}px;` +
      `border-radius:50%;box-sizing:border-box;background:${b.color};border:2px solid var(--color-ink);` +
      "transform:scale(0);will-change:transform,opacity;";
    root.appendChild(el);
    return {
      el,
      inAt: b.wave * SPREAD_IN + Math.random() * JITTER_IN,
      outAt: b.wave * SPREAD_OUT + Math.random() * JITTER_OUT,
      scale: 0,
      opacity: 1,
    };
  });

  // Name sticker in the same ink-and-paper style as the nav. It has its own background so it
  // reads clearly whatever colours the bubbles are.
  const wrap = document.createElement("div");
  wrap.style.cssText =
    "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;" +
    "padding:0 4vw;pointer-events:none;";
  const tag = document.createElement("div");
  tag.textContent = label;
  tag.style.cssText =
    "max-width:92vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" +
    "background:var(--color-paper);color:var(--color-ink);border:3px solid var(--color-ink);" +
    "box-shadow:6px 6px 0 0 var(--color-ink);border-radius:9999px;padding:0.12em 0.55em 0.16em;" +
    "font-weight:800;font-size:clamp(2.25rem,8vw,6.5rem);letter-spacing:-0.035em;line-height:1.05;" +
    "transform:scale(0);will-change:transform;";
  wrap.appendChild(tag);
  root.appendChild(wrap);

  return { root, bubbles, tag };
}

function startRun(
  el: HTMLElement,
  label: string,
  dir: 1 | -1,
  back: boolean,
  wantsScroll: boolean,
): Run {
  run?.cancel();

  const coverEnd = SPREAD_IN + JITTER_IN + POP_IN;
  const revealStart = coverEnd + HOLD;
  const revealEnd = revealStart + SPREAD_OUT + JITTER_OUT + POP_OUT;
  const riseStart = revealStart - 0.05;
  const total = Math.max(revealEnd, riseStart + RISE);
  const labelIn = coverEnd * 0.55;

  // Only move the page while it is at the top: a transformed page changes how fixed children behave.
  const canRise = !wantsScroll && (!back || window.scrollY < 2);
  const resetScroll = !back && !wantsScroll;

  const { root, bubbles, tag } = buildVeil(label, dir);
  document.body.appendChild(root);
  announce(true);

  // The new page stays hidden until the screen is covered.
  el.style.opacity = "0";
  el.style.pointerEvents = "none";
  el.setAttribute("inert", "");
  if (canRise) {
    el.style.willChange = "transform";
    el.style.transform = `translate3d(0,${RISE_PX}px,0)`;
  }

  let resolveCovered!: () => void;
  const covered = new Promise<void>((r) => (resolveCovered = r));
  let didCover = false;
  let didReveal = false;
  let released = false;
  let navBack = false;
  let done = false;
  let refreshTimer: number | undefined;
  // Declared up here because `self.cancel` (defined below) needs it, but the animation that
  // produces it can only start after `self` exists, so it is assigned later.
  // eslint-disable-next-line prefer-const
  let controls: { stop: () => void } | undefined;

  const draw = (t: number) => {
    // Bubbles: pop up with a little overshoot, then burst outward and fade.
    for (const b of bubbles) {
      const p = clamp01((t - b.inAt) / POP_IN);
      const q = clamp01((t - revealStart - b.outAt) / POP_OUT);
      let scale: number;
      let opacity: number;
      if (q > 0) {
        scale = 1 + 0.3 * Math.sin((q * Math.PI) / 2);
        opacity = 1 - q * q;
      } else {
        scale = outBack(p);
        opacity = 1;
      }
      if (scale !== b.scale) {
        b.scale = scale;
        b.el.style.transform = `scale(${scale})`;
      }
      if (opacity !== b.opacity) {
        b.opacity = opacity;
        b.el.style.opacity = String(opacity);
      }
    }

    // Name sticker: pops in with a little spin, shrinks away before the bubbles burst.
    const inL = outBack(clamp01((t - labelIn) / 0.45));
    const outL = clamp01((t - (revealStart - 0.05)) / 0.3);
    const sc = outL > 0 ? 1 - Math.pow(outL, 3) : inL;
    tag.style.transform = `scale(${sc}) rotate(${-3 + (1 - sc) * 14}deg)`;

    // Page: visible behind the bubbles once covered, then settles upward as they burst.
    if (t >= coverEnd) el.style.opacity = "1";
    if (canRise) {
      const rp = clamp01((t - riseStart) / RISE);
      el.style.transform = rp >= 1 ? "" : `translate3d(0,${(1 - outExpo(rp)) * RISE_PX}px,0)`;
    }
  };

  const finish = (natural: boolean) => {
    if (done) return;
    done = true;
    window.clearTimeout(refreshTimer);
    root.remove();
    announce(false);
    el.style.opacity = "";
    el.style.transform = "";
    el.style.pointerEvents = "";
    el.style.willChange = "";
    el.removeAttribute("inert");
    resolveCovered();
    if (run === self) run = null;
    if (natural) {
      // Positions were measured while the page was hidden and moving: measure again now.
      ScrollTrigger.refresh();
      window.dispatchEvent(new Event("resize"));
    }
  };

  const self: Run = {
    covered,
    cancel: () => {
      controls?.stop();
      finish(false);
    },
  };
  run = self;

  draw(0);

  controls = animate(0, total, {
    duration: total,
    ease: "linear",
    onUpdate: (t) => {
      draw(t);

      if (!didCover && t >= coverEnd + 0.02) {
        didCover = true;
        // Everything is covered: put the new page at the top, then let the old one go.
        if (resetScroll) {
          getLenis()?.scrollTo(0, { immediate: true });
          window.scrollTo(0, 0);
        }
        resolveCovered();
        refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
      }
      if (!didReveal && t >= revealStart) {
        didReveal = true;
        // Hook for page animations that should start when the page is actually seen.
        window.dispatchEvent(new CustomEvent("page-reveal"));
      }
      if (!navBack && t >= revealEnd - 0.4) {
        navBack = true;
        announce(false);
      }
      if (!released && t >= revealEnd - 0.25) {
        released = true;
        el.style.pointerEvents = "";
        el.removeAttribute("inert");
        root.style.pointerEvents = "none";
      }
    },
    onComplete: () => finish(true),
  });

  return self;
}

/* ---------- Component ---------- */

export default function PageTransition({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Reduced motion gets a plain fade. Everything else, phones included, gets the bubbles
  // (they only move flat layers, so they are cheap).
  const simple = !!useReducedMotion();
  const [present, safeToRemove] = usePresence();
  const { pathname, hash, state } = useLocation();

  // Kept out of the effect dependencies so a new identity can't restart a running animation.
  // They are refreshed in a layout effect (not during render) so React's purity rules are met.
  const removeRef = useRef(safeToRemove);
  const pathRef = useRef(pathname);
  const wantsScrollRef = useRef(!!hash || !!(state as { scrollTo?: string } | null)?.scrollTo);

  // Must stay ABOVE the effects below: effects run in order, and the entering effect reads these refs.
  useLayoutEffect(() => {
    removeRef.current = safeToRemove;
    pathRef.current = pathname;
    wantsScrollRef.current = !!hash || !!(state as { scrollTo?: string } | null)?.scrollTo;
  });

  // Decided once per page, so React's dev double-run of effects can't animate the first page.
  const skipRef = useRef<boolean | null>(null);

  // Entering: this page starts the bubbles, hidden until they have covered the screen.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (skipRef.current === null) {
      skipRef.current = firstPage;
      firstPage = false;
    }
    if (skipRef.current) return;

    if (simple) {
      el.style.opacity = "0";
      const c = animate(0, 1, {
        duration: 0.25,
        ease: easeOut,
        onUpdate: (v) => {
          el.style.opacity = String(v);
        },
        onComplete: () => {
          el.style.opacity = "";
          ScrollTrigger.refresh();
        },
      });
      return () => c.stop();
    }

    const back = performance.now() - poppedAt < 1000;
    const r = startRun(el, labelFor(pathRef.current), back ? -1 : 1, back, wantsScrollRef.current);
    return () => r.cancel();
  }, [simple]);

  // Leaving: the old page stays put under the bubbles and is removed the moment they cover it.
  useEffect(() => {
    if (present) return;
    const el = ref.current;
    if (!el) {
      removeRef.current?.();
      return;
    }

    if (simple) {
      const c = animate(0, 1, {
        duration: 0.2,
        ease: easeIn,
        onUpdate: (v) => {
          el.style.opacity = String(1 - v);
        },
        onComplete: () => removeRef.current?.(),
      });
      return () => c.stop();
    }

    // A page that is on its way out shouldn't take clicks or focus.
    el.setAttribute("inert", "");
    const r = run;
    if (!r) {
      removeRef.current?.();
      return () => el.removeAttribute("inert");
    }
    let live = true;
    r.covered.then(() => {
      if (live) removeRef.current?.();
    });
    return () => {
      live = false;
      el.removeAttribute("inert");
    };
  }, [present, simple]);

  return <div ref={ref}>{children}</div>;
}