import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { MouseEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  animate,
  motion,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowDown, ArrowUp, Check } from "lucide-react";
import { SITE } from "../content/site";
import { introFresh, useIntroReady } from "../lib/intro";
import { getLenis } from "../lib/lenis";
import { openPalette, shortcutHint } from "../lib/palette";
import { scrollToId } from "../lib/scrollTo";

/*
  Nav, gooey edition
  ------------------
  The whole nav is a set of separate blobs (brand, links, clock, search, resume). They sit a few
  pixels apart and an SVG "goo" filter fuses them whenever they get close, so they behave like
  liquid:

  - Collapse on scroll: links, clock, search and Resume shrink to nothing and melt into the brand
    blob. A section blob and a "next" droplet pour out in their place.
  - The active-link highlight is a liquid drop. Its leading edge races ahead and the trailing edge
    lags, so it stretches as it travels. A teardrop hangs under the links capsule and follows it,
    wobbling.
  - Phones: a menu blob. Tapping it makes the section blobs and action blobs split off and pour
    down into big tap targets, fusing with each other while they travel.

  How the goo works: the filter blurs the shapes, sharpens the alpha so the blur turns into
  smooth bridges, then draws the ORIGINAL crisp graphic on top (feComposite "atop"). That is why
  text stays sharp and only the gaps between blobs turn liquid.
  Tune the feel with GOO_BLUR (more = stickier / longer necks) and the margins (GAP).
*/

/* ---------- Content you can edit ---------- */

const TIMEZONE = "Asia/Kolkata";
const CITY = "HYD";
const STATUS = "Available"; // keep it about as short as the time so the blob doesn't change width

const LINKS = [
  { label: "About", id: "about", extra: "hidden sm:block" },
  { label: "Work", id: "work", extra: "" },
  { label: "Contact", id: "contact", extra: "" },
];

// Sections the scroll-spy watches, in page order.
const SPY = ["about", "now", "expertise", "work", "process", "contact"];
const NAMES: Record<string, string> = {
  top: "Home",
  about: "About",
  now: "Now",
  expertise: "Expertise",
  work: "Work",
  process: "Process",
  contact: "Contact",
};
// Sections without their own link keep the highlight on the nearest link.
const SECTION_LINK: Record<string, string> = {
  about: "about",
  now: "about",
  expertise: "about",
  work: "work",
  process: "work",
  contact: "contact",
};

/* ---------- Constants ---------- */

const GOO_BLUR = 7; // blur radius of the goo filter
const GAP = 6; // px between blobs on the bar (close enough that they fuse)
const ITEM_H = 52; // height of a phone-menu blob
const ITEM_GAP = 12; // gap between phone-menu blobs (they only fuse while moving)
const NAV_H = 44;
const LOCK_MS = 1500; // after a click, the highlight stays on the target while the page scrolls
const PEEK_MS = 2600; // how long the full bar stays after you scroll up
const EDGE_PX = 72; // moving the mouse this close to the top edge brings the full bar back

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const gooey = { type: "spring", stiffness: 240, damping: 20 } as const; // wobbly, for blobs

const roll = {
  enter: (d: number) => ({ y: d > 0 ? "100%" : "-100%", opacity: 0 }),
  center: { y: "0%", opacity: 1 },
  exit: (d: number) => ({ y: d > 0 ? "-100%" : "100%", opacity: 0 }),
};

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: TIMEZONE,
});

// The current time in ms. Only ever called from event handlers, never while rendering.
const stamp = () => Date.now();
const pad = (n: number) => String(n).padStart(2, "0");

// Freeze / unfreeze page scrolling (used while the phone menu is open).
const lockScroll = () => {
  getLenis()?.stop();
  document.documentElement.style.overflow = "hidden";
};
const unlockScroll = () => {
  document.documentElement.style.overflow = "";
  getLenis()?.start();
};

/* ---------- Small hooks ---------- */

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const parts = clockFormat.formatToParts(now);
  return {
    hh: parts.find((p) => p.type === "hour")?.value ?? "--",
    mm: parts.find((p) => p.type === "minute")?.value ?? "--",
    tick: now.getSeconds() % 2 === 0,
  };
}

/* ---------- Small pieces ---------- */

// The goo filter. Rendered once, referenced from CSS as url(#nav-goo).
function GooDefs() {
  return (
    <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden="true" focusable="false">
      <defs>
        <filter id="nav-goo" x="-20%" y="-60%" width="140%" height="220%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation={GOO_BLUR} result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"
            result="goo"
          />
          {/* Crisp original on top of the liquid bridges, so text and edges stay sharp. */}
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    </svg>
  );
}

// A blob on the bar. Its width melts to 0 (into the neighbour) when closed.
function Slot({
  open,
  reduce,
  delay = 0,
  display = "flex",
  className = "",
  children,
}: {
  open: boolean;
  reduce: boolean;
  delay?: number;
  display?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      // Clip left/right (so content can't spill while the blob is narrow) but let drips hang
      // out of the top and bottom.
      style={{ clipPath: "inset(-18px 0px -18px 0px)" }}
      className={`relative h-11 shrink-0 items-center whitespace-nowrap rounded-full ${display} ${className}`}
      initial={false}
      animate={{ width: open ? "auto" : 0, marginLeft: open ? GAP : 0 }}
      transition={reduce ? { duration: 0 } : { ...gooey, delay }}
      inert={!open}
    >
      {children}
    </motion.div>
  );
}

// Letters roll up one by one to reveal a second copy underneath.
function Roll({ text, on, reduce }: { text: string; on: boolean; reduce: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex overflow-hidden"
      style={{ height: "1rem", lineHeight: "1rem" }}
    >
      {text.split("").map((ch, i) => (
        <motion.span
          key={i}
          className="relative inline-block"
          animate={{ y: on && !reduce ? "-100%" : "0%" }}
          transition={{ type: "spring", stiffness: 520, damping: 30, delay: i * 0.02 }}
        >
          <span className="block">{ch}</span>
          <span className="absolute left-0 top-full block">{ch}</span>
        </motion.span>
      ))}
    </span>
  );
}

// A number that rolls like an odometer when it changes.
function Odo({ value, dir }: { value: string; dir: number }) {
  return (
    <span className="relative block h-4 overflow-hidden tabular-nums leading-4">
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.span
          key={value}
          custom={dir}
          variants={roll}
          initial="enter"
          animate="center"
          exit="exit"
          className="block"
          transition={spring}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

// Local time plus availability. Hover swaps the time for the status.
function Clock({ reduce }: { reduce: boolean }) {
  const { hh, mm, tick } = useClock();
  const [hover, setHover] = useState(false);
  const flip = hover && !reduce;

  return (
    <span
      className="inline-flex h-11 items-center gap-2 px-4 font-mono text-[10px] uppercase tracking-widest"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <span className="sr-only">
        {CITY} time {hh}:{mm}. Available for internships and freelance work.
      </span>
      <span aria-hidden="true" className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <span aria-hidden="true" className="relative grid h-4 overflow-hidden leading-4">
        <motion.span
          className="col-start-1 row-start-1 tabular-nums"
          animate={{ y: flip ? "-110%" : "0%" }}
          transition={spring}
        >
          {CITY} {hh}
          <span style={{ opacity: tick ? 1 : 0.25, transition: "opacity 0.2s" }}>:</span>
          {mm}
        </motion.span>
        <motion.span
          className="col-start-1 row-start-1"
          initial={false}
          animate={{ y: flip ? "0%" : "110%" }}
          transition={spring}
        >
          {STATUS}
        </motion.span>
      </span>
    </span>
  );
}

// One link inside the links capsule. The liquid highlight lives in the capsule, not here.
function NavItem({
  link: l,
  on,
  hovering,
  current,
  reduce,
  setEl,
  onGo,
  setHoverId,
}: {
  link: (typeof LINKS)[number];
  on: boolean;
  hovering: boolean;
  current: boolean;
  reduce: boolean;
  setEl: (el: HTMLAnchorElement | null) => void;
  onGo: (e: MouseEvent<HTMLAnchorElement>, id: string) => void;
  setHoverId: (id: string | null) => void;
}) {
  return (
    <motion.a
      ref={setEl}
      href={`/#${l.id}`}
      onClick={(e) => onGo(e, l.id)}
      // Touch has no hover, so a finger never puts the link in the "hovered" look.
      onPointerEnter={(e) => e.pointerType !== "touch" && setHoverId(l.id)}
      onPointerLeave={() => setHoverId(null)}
      // Only keyboard focus counts as "hovered".
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) setHoverId(l.id);
      }}
      onBlur={() => setHoverId(null)}
      aria-current={current ? "location" : undefined}
      whileTap={reduce ? undefined : { scale: 0.92 }}
      className={`relative z-10 touch-manipulation whitespace-nowrap rounded-full px-3 py-2.5 font-mono text-xs uppercase tracking-widest transition-colors duration-200 ${l.extra} ${
        on ? "text-ink" : ""
      }`}
    >
      <span className="sr-only">{l.label}</span>
      <Roll text={l.label} on={hovering} reduce={reduce} />
    </motion.a>
  );
}

/* ---------- Nav ---------- */

export default function Nav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reduce = !!useReducedMotion();
  const ready = useIntroReady();
  const [fresh] = useState(introFresh);
  // Phones get the compact bar + the pouring menu. Matches Tailwind's `sm` breakpoint.
  const mobile = useMedia("(max-width: 639px)");

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });

  // A dot rides the progress ring, one step ahead of the stroke.
  const orbit = useTransform(progress, (v) => v * 360 - 90);
  const orbitOpacity = useTransform(progress, [0, 0.015], [0, 1]);

  const jelly = useAnimationControls();

  // The section the scroll-spy last found. Only meaningful on the home page.
  const [spyActive, setSpyActive] = useState<string | null>(null);
  const active = pathname === "/" ? spyActive : null;
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [hot, setHot] = useState(false);
  const [focused, setFocused] = useState(false);
  const [peek, setPeek] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [brandHover, setBrandHover] = useState(false);
  const [kbd, setKbd] = useState(false);
  const [saved, setSaved] = useState(false);
  // True while a page transition is running: the whole nav slides out of sight.
  const [away, setAway] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // After the intro has played, blobs no longer wait their turn when they open or close.
  const [settled, setSettled] = useState(false);
  const peekTimer = useRef<number | undefined>(undefined);
  const savedTimer = useRef<number | undefined>(undefined);
  const scrolledRef = useRef(false);
  const lock = useRef<{ id: string | null; until: number } | null>(null);

  const menuShown = menuOpen && mobile && !away;

  // Scrolled far enough to collapse; scrolling up briefly brings the full bar back.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 240);
      if (y < last - 8) {
        setPeek(true);
        window.clearTimeout(peekTimer.current);
        peekTimer.current = window.setTimeout(() => setPeek(false), PEEK_MS);
      } else if (y > last + 8) {
        window.clearTimeout(peekTimer.current);
        setPeek(false);
      }
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(peekTimer.current);
    };
  }, []);

  useEffect(() => {
    scrolledRef.current = scrolled;
  }, [scrolled]);

  // Moving the mouse to the very top edge of the screen brings the full bar back for a moment.
  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== "mouse" || !scrolledRef.current || e.clientY > EDGE_PX) return;
      setPeek(true);
      window.clearTimeout(peekTimer.current);
      peekTimer.current = window.setTimeout(() => setPeek(false), PEEK_MS);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Scroll-spy: which section is under the middle of the screen. Home page only.
  useEffect(() => {
    if (pathname !== "/") return;
    let raf = 0;
    const check = () => {
      raf = 0;
      const mid = window.innerHeight * 0.45;
      let found: string | null = null;
      for (let i = 0; i < SPY.length; i++) {
        const id = SPY[i];
        const el = document.getElementById(id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (found === null && r.top <= mid && r.bottom >= mid) found = id;
      }
      if (lock.current && Date.now() < lock.current.until) {
        setSpyActive(lock.current.id);
        return;
      }
      setSpyActive(found);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    const t = window.setTimeout(onScroll, 900);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  // Pressing the palette shortcut presses the Search blob too.
  useEffect(() => {
    let t: number | undefined;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        setKbd(true);
        window.clearTimeout(t);
        t = window.setTimeout(() => setKbd(false), 220);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
      window.clearTimeout(savedTimer.current);
    };
  }, []);

  // PageTransition tells the nav when a transition starts and ends.
  useEffect(() => {
    const onTransition = (e: Event) => {
      setAway(!!(e as CustomEvent<{ active: boolean }>).detail?.active);
    };
    window.addEventListener("page-transition", onTransition);
    return () => window.removeEventListener("page-transition", onTransition);
  }, []);

  // Once the intro has played, stop staggering the blobs.
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setSettled(true), 1800);
    return () => window.clearTimeout(t);
  }, [ready]);

  // While the phone menu is open: freeze the page behind it and let Esc close it.
  useEffect(() => {
    if (!menuShown) return;
    lockScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [menuShown]);

  const collapsed = !reduce && scrolled && !hot && !focused && !peek;
  // Phones always use the compact bar; desktop collapses it on scroll.
  const compact = mobile || collapsed;
  const spyLink = active ? (SECTION_LINK[active] ?? null) : null;
  const lensId = hoverId ?? spyLink;
  const label = NAMES[active ?? "top"] ?? "Home";
  const step = active ? SPY.indexOf(active) + 1 : 0;
  const stepIndex = active ? SPY.indexOf(active) : -1;
  const nextId = stepIndex < SPY.length - 1 ? SPY[stepIndex + 1] : null;
  const nextName = nextId ? (NAMES[nextId] ?? nextId) : "top";

  // Which way the section name rolls (previous step kept in state, updated while rendering).
  const [stepState, setStepState] = useState({ step, dir: 1 });
  if (stepState.step !== step) {
    setStepState({ step, dir: step >= stepState.step ? 1 : -1 });
  }
  const stepDir = stepState.dir;

  // Squash and stretch the whole bar each time the current section changes.
  const firstLabel = useRef(true);
  useEffect(() => {
    if (firstLabel.current) {
      firstLabel.current = false;
      return;
    }
    if (reduce) return;
    jelly.start({
      scaleX: [1, 1.05, 0.98, 1],
      scaleY: [1, 0.92, 1.03, 1],
      transition: { duration: 0.55, ease: "easeOut" },
    });
  }, [label, reduce, jelly]);

  /* ----- The liquid highlight: two edges with different springs, plus a hanging drip ----- */

  const linkEls = useRef<Record<string, HTMLAnchorElement | null>>({});
  const placed = useRef(false);
  const lensL = useMotionValue(0);
  const lensR = useMotionValue(0);
  const lensW = useTransform([lensL, lensR], (v: number[]) => Math.max(0, v[1] - v[0]));
  const dripTarget = useTransform([lensL, lensR], (v: number[]) => (v[0] + v[1]) / 2 - 7);
  const dripX = useSpring(dripTarget, { stiffness: 120, damping: 12 });
  const lensOn = lensId !== null;

  useEffect(() => {
    if (!lensId) return;
    let alive = true;
    const sync = (instant: boolean) => {
      const el = linkEls.current[lensId];
      if (!el || !alive) return;
      const l = el.offsetLeft;
      const r = l + el.offsetWidth;
      if (instant || reduce || !placed.current) {
        lensL.jump(l);
        lensR.jump(r);
        placed.current = true;
        return;
      }
      // The edge in the direction of travel races ahead; the other drags behind.
      const right = (l + r) / 2 > (lensL.get() + lensR.get()) / 2;
      animate(lensL, l, { type: "spring", stiffness: right ? 150 : 420, damping: right ? 16 : 26 });
      animate(lensR, r, { type: "spring", stiffness: right ? 420 : 150, damping: right ? 26 : 16 });
    };
    sync(false);
    const onResize = () => sync(true);
    window.addEventListener("resize", onResize);
    // Link widths change once the web font arrives.
    document.fonts?.ready.then(onResize);
    return () => {
      alive = false;
      window.removeEventListener("resize", onResize);
    };
  }, [lensId, reduce, lensL, lensR]);

  /* ----- Handlers ----- */

  const expand = () => {
    setPeek(true);
    window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setPeek(false), 3000);
  };

  // Closes the phone menu and gives the page its scroll back straight away, so a scroll that
  // starts in the same tap is not swallowed by the lock.
  const closeMenu = () => {
    if (!menuShown) return;
    setMenuOpen(false);
    unlockScroll();
  };

  // A mouse or touch click sends you on your way: the bar lets go of hover and focus so it can
  // collapse and follow the scroll. Keyboard activation (detail 0) keeps focus where it is.
  const release = (e: MouseEvent<HTMLElement>) => {
    closeMenu();
    if (e.detail === 0) return;
    e.currentTarget.blur();
    setHoverId(null);
    setHot(false);
    setFocused(false);
  };

  const go = (id: string | null) => {
    lock.current = { id, until: stamp() + LOCK_MS };
    setSpyActive(id);
    window.setTimeout(() => window.dispatchEvent(new Event("scroll")), LOCK_MS + 100);
  };

  const scrollTop = () => {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { duration: 1.4 });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const jumpTo = (id: string) => {
    go(id);
    if (pathname === "/") scrollToId(id);
    else navigate("/", { state: { scrollTo: id } });
  };

  const toSection = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    release(e);
    jumpTo(id);
  };

  const toTop = (e: MouseEvent<HTMLAnchorElement>) => {
    closeMenu();
    if (pathname !== "/") return;
    e.preventDefault();
    release(e);
    go(null);
    scrollTop();
  };

  const toNext = (e: MouseEvent<HTMLButtonElement>) => {
    release(e);
    if (nextId) jumpTo(nextId);
    else {
      go(null);
      if (pathname === "/") scrollTop();
      else navigate("/");
    }
  };

  const toItem = (e: MouseEvent<HTMLButtonElement>, id: string) => {
    release(e);
    jumpTo(id);
  };

  const onResume = () => {
    setSaved(true);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1800);
  };

  const onSearch = () => {
    closeMenu();
    openPalette();
  };

  // While the intro plays the blobs pour out one after another; afterwards they react instantly.
  const d = (i: number) => (settled ? 0 : (fresh ? 0.45 : 0.9) + i * 0.1);
  const showFull = ready && !compact;
  const showCompact = ready && compact;

  const blob = "bg-ink text-paper";
  const monoBtn =
    "inline-flex h-11 touch-manipulation items-center gap-1.5 px-4 font-mono text-xs uppercase tracking-widest";

  return (
    <>
      <GooDefs />
      <motion.div
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-50 flex justify-center px-3 [-webkit-tap-highlight-color:transparent] sm:top-4"
        initial={false}
        animate={{ y: away ? -140 : 0, opacity: away ? 0 : 1 }}
        transition={
          reduce
            ? { duration: 0 }
            : away
              ? { duration: 0.25, ease: [0.64, 0, 0.78, 0] }
              : { type: "spring", stiffness: 160, damping: 20 }
        }
        inert={away}
      >
        <motion.div className="w-full sm:w-auto" animate={jelly}>
          {/* Everything in here is liquid: the filter fuses blobs that are close together,
              and the drop-shadow outlines the merged shape in orange. */}
          <div
            className="flex flex-col items-stretch"
            style={{ filter: "url(#nav-goo) drop-shadow(3px 3px 0 var(--color-signal))" }}
          >
            <motion.nav
              aria-label="Main"
              className="pointer-events-auto flex items-center justify-start"
              initial={{ y: -90, opacity: 0 }}
              animate={ready ? { y: 0, opacity: 1 } : { y: -90, opacity: 0 }}
              transition={{ type: "spring", stiffness: 140, damping: 16, delay: fresh ? 0.35 : 0.7 }}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setHot(true);
              }}
              onPointerLeave={() => {
                setHot(false);
                setHoverId(null);
              }}
              onFocus={(e) => {
                if ((e.target as HTMLElement).matches(":focus-visible")) setFocused(true);
              }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
              }}
            >
              {/* Brand blob: progress ring, orbiting dot, arrow on hover */}
              <Link
                to="/"
                onClick={toTop}
                aria-label={`${SITE.name}, back to top`}
                className={`relative grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-full ${blob}`}
                onPointerEnter={(e) => e.pointerType !== "touch" && setBrandHover(true)}
                onPointerLeave={() => setBrandHover(false)}
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible")) setBrandHover(true);
                }}
                onBlur={() => setBrandHover(false)}
              >
                <svg viewBox="0 0 36 36" className="absolute inset-1 -rotate-90" aria-hidden="true">
                  <circle
                    cx="18"
                    cy="18"
                    r="16"
                    className="fill-none stroke-current"
                    strokeOpacity="0.2"
                    strokeWidth="2"
                  />
                  <motion.circle
                    cx="18"
                    cy="18"
                    r="16"
                    className="fill-none stroke-signal"
                    strokeWidth="2"
                    strokeLinecap="round"
                    style={{ pathLength: progress }}
                  />
                </svg>
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1"
                  style={{ rotate: orbit, opacity: orbitOpacity }}
                >
                  <span className="absolute -right-px top-1/2 -mt-[3px] h-1.5 w-1.5 rounded-full bg-signal" />
                </motion.span>
                <span className="relative grid h-5 w-6 place-items-center overflow-hidden" aria-hidden="true">
                  <AnimatePresence mode="wait" initial={false}>
                    {brandHover && !reduce ? (
                      <motion.span
                        key="up"
                        initial={{ y: 14, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -14, opacity: 0 }}
                        transition={spring}
                        className="text-signal"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="mark"
                        initial={{ y: 14, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -14, opacity: 0 }}
                        transition={spring}
                        className="font-mono text-[10px] font-bold"
                      >
                        {SITE.shortName}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </Link>

              {/* Links capsule with the liquid highlight and the hanging drip */}
              <Slot open={showFull} reduce={reduce} delay={d(0)} display="hidden sm:flex" className={`${blob} p-1`}>
                <motion.span
                  aria-hidden="true"
                  className="absolute bottom-1 top-1 rounded-full bg-signal"
                  style={{ left: lensL, width: lensW }}
                  initial={false}
                  animate={{ opacity: lensOn ? 1 : 0 }}
                  transition={{ duration: 0.2 }}
                />
                <motion.span
                  aria-hidden="true"
                  className="absolute left-0 top-full -mt-1 block h-3.5 w-3.5"
                  style={{ x: dripX }}
                  initial={false}
                  animate={{ scale: lensOn && !reduce ? 1 : 0 }}
                  transition={gooey}
                >
                  <motion.span
                    className="block h-full w-full rounded-full bg-ink"
                    style={{ transformOrigin: "50% 0%" }}
                    animate={reduce ? undefined : { scaleY: [1, 1.5, 1], y: [0, 2, 0] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                  />
                </motion.span>
                {LINKS.map((l) => (
                  <NavItem
                    key={l.id}
                    link={l}
                    on={lensId === l.id}
                    hovering={hoverId === l.id}
                    current={active === l.id}
                    reduce={reduce}
                    setEl={(el) => {
                      linkEls.current[l.id] = el;
                    }}
                    onGo={toSection}
                    setHoverId={setHoverId}
                  />
                ))}
              </Slot>

              {/* Clock blob (large screens) */}
              <Slot open={showFull} reduce={reduce} delay={d(1)} display="hidden lg:flex" className={blob}>
                <Clock reduce={reduce} />
              </Slot>

              {/* Search blob */}
              <Slot open={showFull} reduce={reduce} delay={d(2)} display="hidden sm:flex" className={blob}>
                <motion.button
                  type="button"
                  onClick={openPalette}
                  aria-label="Open command palette"
                  className={`${monoBtn} rounded-full`}
                  animate={{ scale: kbd ? 0.92 : 1 }}
                  whileTap={reduce ? undefined : { scale: 0.92 }}
                  transition={spring}
                >
                  {shortcutHint}
                </motion.button>
              </Slot>

              {/* Resume blob */}
              {SITE.resumeUrl && (
                <Slot
                  open={showFull}
                  reduce={reduce}
                  delay={d(3)}
                  display="hidden sm:flex"
                  className="bg-signal text-ink"
                >
                  <a href={SITE.resumeUrl} download onClick={onResume} className={`${monoBtn} group`}>
                    Resume
                    <span className="relative grid h-3.5 w-3.5 place-items-center" aria-hidden="true">
                      <AnimatePresence mode="wait" initial={false}>
                        {saved ? (
                          <motion.span
                            key="ok"
                            initial={{ scale: 0, rotate: -90 }}
                            animate={{ scale: 1, rotate: 0 }}
                            exit={{ scale: 0 }}
                            transition={spring}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </motion.span>
                        ) : (
                          <motion.span
                            key="dl"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                            transition={spring}
                          >
                            <ArrowDown className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                  </a>
                </Slot>
              )}

              {/* Section blob: current section (rolling) and a step counter.
                  Fills the bar on phones; on desktop it pours out when the links melt away. */}
              <Slot
                open={showCompact}
                reduce={reduce}
                delay={d(0)}
                className={`${blob} ${mobile ? "min-w-0 flex-1" : ""}`}
              >
                <button
                  type="button"
                  onClick={mobile ? () => setMenuOpen((o) => !o) : expand}
                  aria-label={
                    mobile ? `Current section: ${label}. Open menu` : `Current section: ${label}. Show navigation`
                  }
                  className="flex h-11 min-w-0 flex-1 touch-manipulation items-center gap-2 px-4 font-mono text-xs uppercase tracking-widest"
                >
                  <motion.span
                    aria-hidden="true"
                    className="shrink-0 text-sm leading-none text-signal"
                    animate={reduce ? undefined : { rotate: 360 }}
                    transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                  >
                    ✦
                  </motion.span>
                  <span className="relative block h-4 overflow-hidden">
                    <AnimatePresence mode="popLayout" initial={false} custom={stepDir}>
                      <motion.span
                        key={label}
                        custom={stepDir}
                        variants={roll}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className="block leading-4"
                        transition={spring}
                      >
                        {label}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  <span
                    aria-hidden="true"
                    className="ml-auto flex items-center pl-2 text-[10px] tracking-widest opacity-70"
                  >
                    <Odo value={pad(step)} dir={stepDir} />
                    <span>/{pad(SPY.length)}</span>
                  </span>
                </button>
              </Slot>

              {/* "Next" droplet (desktop): on to the next section, or back to the top */}
              <Slot
                open={showCompact && !mobile}
                reduce={reduce}
                delay={d(1)}
                display="hidden sm:flex"
                className="bg-signal text-ink"
              >
                <motion.button
                  type="button"
                  onClick={toNext}
                  aria-label={nextId ? `Next section: ${nextName}` : "Back to top"}
                  className="group grid h-11 w-11 touch-manipulation place-items-center"
                  whileTap={reduce ? undefined : { scale: 0.85 }}
                  transition={spring}
                >
                  {nextId ? (
                    <ArrowDown
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <ArrowUp
                      className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  )}
                </motion.button>
              </Slot>

              {/* Menu blob (phones): two bars that morph into an X */}
              <motion.button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label={menuShown ? "Close menu" : "Open menu"}
                aria-expanded={menuShown}
                aria-controls="mobile-menu"
                className={`relative ml-1.5 grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-full bg-signal text-ink sm:hidden`}
                animate={{ scale: menuShown && !reduce ? 1.08 : 1 }}
                whileTap={reduce ? undefined : { scale: 0.9 }}
                transition={gooey}
              >
                <span className="relative block h-3 w-5" aria-hidden="true">
                  <motion.span
                    className="absolute left-0 block h-0.5 w-5 rounded-full bg-current"
                    initial={false}
                    animate={{ top: menuShown ? 5 : 0, rotate: menuShown ? 45 : 0 }}
                    transition={reduce ? { duration: 0 } : spring}
                  />
                  <motion.span
                    className="absolute left-0 block h-0.5 w-5 rounded-full bg-current"
                    initial={false}
                    animate={{ top: menuShown ? 5 : 10, rotate: menuShown ? -45 : 0 }}
                    transition={reduce ? { duration: 0 } : spring}
                  />
                </span>
              </motion.button>
            </motion.nav>

            {/* Phone menu: blobs split off the menu button and pour down. They are in the same
                liquid group, so they fuse with the button and with each other on the way. */}
            <AnimatePresence>
              {menuShown && (
                <div
                  key="sheet"
                  id="mobile-menu"
                  role="group"
                  aria-label="Menu"
                  className="pointer-events-auto mt-3 flex flex-col sm:hidden"
                  style={{ gap: ITEM_GAP }}
                >
                  {SPY.map((id, i) => {
                    const cur = i === stepIndex;
                    const from = -(NAV_H / 2 + ITEM_GAP + ITEM_H / 2 + i * (ITEM_H + ITEM_GAP));
                    return (
                      <motion.button
                        key={id}
                        type="button"
                        onClick={(e) => toItem(e, id)}
                        aria-current={cur ? "location" : undefined}
                        style={{ height: ITEM_H, transformOrigin: "calc(100% - 22px) 50%" }}
                        initial={reduce ? false : { y: from, scale: 0.12, opacity: 0.6 }}
                        animate={{ y: 0, scale: 1, opacity: 1 }}
                        exit={
                          reduce
                            ? { opacity: 0 }
                            : {
                                y: from,
                                scale: 0.12,
                                opacity: 0.6,
                                transition: { type: "spring", stiffness: 300, damping: 26, delay: (SPY.length - i) * 0.025 },
                              }
                        }
                        transition={{ type: "spring", stiffness: 230, damping: 19, delay: reduce ? 0 : i * 0.05 }}
                        whileTap={reduce ? undefined : { scale: 0.96 }}
                        className={`flex w-full touch-manipulation items-center gap-3 rounded-full px-6 text-left ${
                          cur ? "bg-signal text-ink" : blob
                        }`}
                      >
                        <motion.span
                          className="flex w-full items-center gap-3"
                          initial={reduce ? false : { opacity: 0 }}
                          animate={{ opacity: 1, transition: { delay: reduce ? 0 : 0.2 + i * 0.05 } }}
                          exit={{ opacity: 0, transition: { duration: 0.1 } }}
                        >
                          <span className="w-5 font-mono text-[10px] tracking-widest opacity-60">{pad(i + 1)}</span>
                          <span className="flex-1 text-xl font-bold leading-none tracking-tight">{NAMES[id]}</span>
                        </motion.span>
                      </motion.button>
                    );
                  })}

                  <div className="grid grid-cols-2" style={{ gap: ITEM_GAP }}>
                    {[
                      { key: "search", text: "Search", onClick: onSearch, cls: blob },
                      ...(SITE.resumeUrl ? [{ key: "resume", text: saved ? "Saved" : "Resume", cls: "bg-signal text-ink" }] : []),
                    ].map((b, j) => {
                      const i = SPY.length + j;
                      const from = -(NAV_H / 2 + ITEM_GAP + ITEM_H / 2 + i * (ITEM_H + ITEM_GAP));
                      const common = {
                        style: { height: ITEM_H, transformOrigin: "calc(100% - 22px) 50%" },
                        initial: reduce ? false : { y: from, scale: 0.12, opacity: 0.6 },
                        animate: { y: 0, scale: 1, opacity: 1 },
                        exit: reduce
                          ? { opacity: 0 }
                          : { y: from, scale: 0.12, opacity: 0.6, transition: { type: "spring" as const, stiffness: 300, damping: 26 } },
                        transition: { type: "spring" as const, stiffness: 230, damping: 19, delay: reduce ? 0 : i * 0.05 },
                        whileTap: reduce ? undefined : { scale: 0.96 },
                        className: `flex touch-manipulation items-center justify-center gap-2 rounded-full font-mono text-xs uppercase tracking-widest ${b.cls} ${
                          !SITE.resumeUrl ? "col-span-2" : ""
                        }`,
                      };
                      return b.key === "resume" ? (
                        <motion.a key={b.key} href={SITE.resumeUrl} download onClick={onResume} {...common}>
                          {b.text}
                          {saved ? <Check className="h-4 w-4" aria-hidden="true" /> : <ArrowDown className="h-4 w-4" aria-hidden="true" />}
                        </motion.a>
                      ) : (
                        <motion.button key={b.key} type="button" onClick={b.onClick} {...common}>
                          {b.text}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>

      {/* Tap-outside scrim. In a portal so `position: fixed` isn't affected by the nav's
          transforms and filter. */}
      {createPortal(
        <AnimatePresence>
          {menuShown && (
            <motion.button
              key="scrim"
              type="button"
              tabIndex={-1}
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm sm:hidden"
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}