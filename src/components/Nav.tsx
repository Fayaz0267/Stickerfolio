import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { ArrowDown, ArrowRight, ArrowUp, Check } from "lucide-react";
import { SITE } from "../content/site";
import { introFresh, useIntroReady } from "../lib/intro";
import { getLenis } from "../lib/lenis";
import { openPalette, shortcutHint } from "../lib/palette";
import { scrollToId } from "../lib/scrollTo";

/*
  Nav, redesigned
  ---------------
  Look
  - When it shrinks to the compact pill it turns ink (dark) with an orange shadow, so it stands out
    on both the cream pages and the dark Work panel. The colours fade between the two looks.
  - The progress ring and brand flip are drawn in the current text colour, so they work on both.
  - The thin scroll-track lines under the links are gone. Progress is shown by the brand ring and,
    in the compact pill, by a row of dots.

  Behaviour (the compact pill is smarter)
  - A little orange star spins beside the section name, and a light sweeps across the pill each time
    the section changes.
  - A row of dots shows where you are: visited sections are bright, the current one stretches into an
    orange pill, the rest are dim. Click any dot to jump to that section.
  - A small orange "next" button jumps to the next section, and on the last section it turns into an
    up arrow that takes you back to the top.
  - Moving the mouse to the very top edge of the screen brings the full bar back for a moment, even
    when you are not over the pill.
  - Scrolling up still brings the full bar back, and it now stays a little longer.
  Everything else works as before: scroll-spy, the sliding lens, letter roll, magnetic links, clock,
  command palette button, Resume, preview card, and sliding away during page transitions.
*/

/* ---------- Content you can edit ---------- */

const TIMEZONE = "Asia/Kolkata";
const CITY = "HYD";
const STATUS = "Available"; // keep it about as short as the time so the pill doesn't change width

const LINKS = [
  { label: "About", id: "about", extra: "hidden sm:inline-block", blurb: "Who I am and what I build" },
  { label: "Work", id: "work", extra: "", blurb: "Projects I've shipped and prototyped" },
  { label: "Contact", id: "contact", extra: "", blurb: "Say hello. I reply fast." },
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
// Sections without their own link keep the lens on the nearest link.
const SECTION_LINK: Record<string, string> = {
  about: "about",
  now: "about",
  expertise: "about",
  work: "work",
  process: "work",
  contact: "contact",
};

/* ---------- Motion constants ---------- */

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const MAX_SKEW = 3; // degrees the pill leans while you scroll fast
const MAGNET = { x: 0.18, y: 0.3 }; // how far link labels lean toward the cursor
const LOCK_MS = 1500; // after a click, the lens stays on the target while the page scrolls there
const PEEK_MS = 2600; // how long the full bar stays after you scroll up
const EDGE_PX = 72; // moving the mouse this close to the top edge brings the full bar back

const face: CSSProperties = {
  backfaceVisibility: "hidden",
  WebkitBackfaceVisibility: "hidden",
};

const slide = {
  enter: (d: number) => ({ x: d * 20, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: -d * 20, opacity: 0 }),
};

// The section name rolls up when you scroll down and down when you scroll up.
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

/* ---------- Small pieces ---------- */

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

// Local time plus availability. Hover swaps the time for the status.
function Clock({ reduce }: { reduce: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const [hover, setHover] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const parts = clockFormat.formatToParts(now);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "--";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "--";
  const tick = now.getSeconds() % 2 === 0;
  const flip = hover && !reduce;

  return (
    <span
      className="hidden items-center gap-2 whitespace-nowrap px-2 font-mono text-[10px] uppercase tracking-widest lg:inline-flex"
      onPointerEnter={() => setHover(true)}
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

type ItemProps = {
  link: (typeof LINKS)[number];
  index: number;
  on: boolean;
  hovering: boolean;
  lensIsHover: boolean;
  current: boolean;
  reduce: boolean;
  ready: boolean;
  fresh: boolean;
  onGo: (e: MouseEvent<HTMLAnchorElement>, id: string) => void;
  setHoverId: (id: string | null) => void;
};

// One nav link: letter roll, magnetic label, staggered entrance, shared lens.
function NavItem({
  link: l,
  index,
  on,
  hovering,
  lensIsHover,
  current,
  reduce,
  ready,
  fresh,
  onGo,
  setHoverId,
}: ItemProps) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 300, damping: 20 });
  const y = useSpring(my, { stiffness: 300, damping: 20 });

  const lean = (e: PointerEvent<HTMLAnchorElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - (r.left + r.width / 2)) * MAGNET.x);
    my.set((e.clientY - (r.top + r.height / 2)) * MAGNET.y);
  };
  const settle = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.a
      href={`/#${l.id}`}
      onClick={(e) => {
        settle();
        onGo(e, l.id);
      }}
      onPointerEnter={() => setHoverId(l.id)}
      onPointerMove={lean}
      onPointerLeave={() => {
        setHoverId(null);
        settle();
      }}
      // Only keyboard focus counts as "hovered". A mouse click also focuses the link,
      // and that used to leave it stuck in the hover state.
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) setHoverId(l.id);
      }}
      onBlur={() => setHoverId(null)}
      aria-current={current ? "location" : undefined}
      initial={{ y: 12, opacity: 0 }}
      animate={ready ? { y: 0, opacity: 1 } : { y: 12, opacity: 0 }}
      transition={{ ...spring, delay: (fresh ? 0.75 : 1.2) + index * 0.07 }}
      whileTap={reduce ? undefined : { scale: 0.94 }}
      className={`relative isolate whitespace-nowrap rounded-full px-3 py-1.5 font-mono text-xs uppercase tracking-widest transition-colors duration-200 ${l.extra} ${
        on ? (lensIsHover ? "text-paper" : "text-ink") : ""
      }`}
    >
      {on && (
        <motion.span
          layoutId="nav-lens"
          aria-hidden="true"
          className={`absolute inset-0 -z-10 rounded-full ${lensIsHover ? "bg-ink" : "bg-signal"}`}
          transition={reduce ? { duration: 0 } : spring}
        />
      )}
      <span className="sr-only">{l.label}</span>
      <motion.span className="relative block" style={{ x, y }}>
        <Roll text={l.label} on={hovering} reduce={reduce} />
      </motion.span>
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

  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });

  // A dot rides the progress ring, one step ahead of the stroke.
  const orbit = useTransform(progress, (v) => v * 360 - 90);
  const orbitOpacity = useTransform(progress, [0, 0.015], [0, 1]);

  // The whole pill leans a little in the direction you scroll.
  const velocity = useVelocity(scrollY);
  const skewRaw = useTransform(velocity, [-2500, 0, 2500], [MAX_SKEW, 0, -MAX_SKEW]);
  const skew = useSpring(skewRaw, { stiffness: 200, damping: 22 });

  const jelly = useAnimationControls();

  // The section the scroll-spy last found. Only meaningful on the home page, so `active` below
  // is worked out from it while rendering (no extra effect needed to clear it on other pages).
  const [spyActive, setSpyActive] = useState<string | null>(null);
  const active = pathname === "/" ? spyActive : null;
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [hot, setHot] = useState(false);
  const [focused, setFocused] = useState(false);
  const [peek, setPeek] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [brandHover, setBrandHover] = useState(false);
  const [ripple, setRipple] = useState<{ x: number; y: number; k: number } | null>(null);
  const [kbd, setKbd] = useState(false);
  const [saved, setSaved] = useState(false);
  // Bumps each time the section changes, to send a light across the compact pill.
  const [glint, setGlint] = useState(0);
  // True while a page transition is running: the whole nav slides out of sight.
  const [away, setAway] = useState(false);
  const peekTimer = useRef<number | undefined>(undefined);
  const savedTimer = useRef<number | undefined>(undefined);
  const scrolledRef = useRef(false);
  // After a click the lens goes straight to the target and ignores the sections the page scrolls past.
  const lock = useRef<{ id: string | null; until: number } | null>(null);

  // Scrolled far enough to collapse; scrolling up briefly brings the full pill back.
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
    // The page may still be animating in when the route changes.
    const t = window.setTimeout(onScroll, 900);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  // Pressing the palette shortcut presses the button too.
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

  const collapsed = !reduce && scrolled && !hot && !focused && !peek;
  const spyLink = active ? (SECTION_LINK[active] ?? null) : null;
  const lensId = hoverId ?? spyLink;
  const lensIsHover = hoverId !== null;
  const label = NAMES[active ?? "top"] ?? "Home";
  const step = active ? SPY.indexOf(active) + 1 : 0;

  // Where the compact pill's "next" button goes. null means: back to the top.
  const stepIndex = active ? SPY.indexOf(active) : -1;
  const nextId = stepIndex < SPY.length - 1 ? SPY[stepIndex + 1] : null;
  const nextName = nextId ? (NAMES[nextId] ?? nextId) : "top";

  // Which way the section name rolls. The previous step is kept in state and updated while
  // rendering (the pattern React recommends), so no ref is read during render.
  const [stepState, setStepState] = useState({ step, dir: 1 });
  if (stepState.step !== step) {
    setStepState({ step, dir: step >= stepState.step ? 1 : -1 });
  }
  const stepDir = stepState.dir;

  // Each time the section name changes, send a light across the compact pill.
  const [glintLabel, setGlintLabel] = useState(label);
  if (glintLabel !== label) {
    setGlintLabel(label);
    if (!reduce) setGlint((g) => g + 1);
  }

  // Squash and stretch each time the current section changes.
  const firstLabel = useRef(true);
  useEffect(() => {
    if (firstLabel.current) {
      firstLabel.current = false;
      return;
    }
    if (reduce) return;
    jelly.start({
      scaleX: [1, 1.07, 0.97, 1],
      scaleY: [1, 0.9, 1.04, 1],
      transition: { duration: 0.5, ease: "easeOut" },
    });
  }, [label, reduce, jelly]);

  // Preview card under the pill, sliding left or right depending on which link you moved to.
  // Same idea as above: the last hovered link is kept in state, not in a ref.
  const hovered = hoverId ? LINKS.find((l) => l.id === hoverId) : undefined;
  const hoveredIndex = hovered ? LINKS.indexOf(hovered) : -1;
  const [cardState, setCardState] = useState({ index: 0, dir: 1 });
  if (hovered && cardState.index !== hoveredIndex) {
    setCardState({ index: hoveredIndex, dir: hoveredIndex >= cardState.index ? 1 : -1 });
  }
  const dir = cardState.dir;
  const showCard = !!hovered && !collapsed && (hot || focused);

  // Cursor spotlight inside the pill.
  const sx = useMotionValue(0);
  const sy = useMotionValue(0);
  const spot = useMotionTemplate`radial-gradient(110px circle at ${sx}px ${sy}px, rgba(255,90,31,0.2), transparent 70%)`;
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    sx.set(e.clientX - r.left);
    sy.set(e.clientY - r.top);
  };

  // A ring spreads out from wherever you press the pill.
  const onDown = (e: PointerEvent<HTMLElement>) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    setRipple({ x: e.clientX - r.left, y: e.clientY - r.top, k: stamp() });
  };

  // The Resume button leans toward the cursor.
  const magX = useMotionValue(0);
  const magY = useMotionValue(0);
  const mx = useSpring(magX, { stiffness: 220, damping: 16 });
  const my = useSpring(magY, { stiffness: 220, damping: 16 });
  const onMag = (e: PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    magX.set((e.clientX - (r.left + r.width / 2)) * 0.22);
    magY.set((e.clientY - (r.top + r.height / 2)) * 0.3);
  };
  const offMag = () => {
    magX.set(0);
    magY.set(0);
  };

  const expand = () => {
    setPeek(true);
    window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setPeek(false), 3000);
  };

  // A mouse or touch click sends you on your way: the pill lets go of hover and focus so it can
  // collapse and follow the scroll. Keyboard activation (detail 0) keeps focus where it is.
  const release = (e: MouseEvent<HTMLElement>) => {
    if (e.detail === 0) return;
    e.currentTarget.blur();
    setHoverId(null);
    setHot(false);
    setFocused(false);
    offMag();
  };

  const go = (id: string | null) => {
    lock.current = { id, until: stamp() + LOCK_MS };
    setSpyActive(id);
    // Re-run the scroll-spy once the page has arrived.
    window.setTimeout(() => window.dispatchEvent(new Event("scroll")), LOCK_MS + 100);
  };

  const scrollTop = () => {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { duration: 1.4 });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toSection = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    release(e);
    go(id);
    if (pathname === "/") scrollToId(id);
    else navigate("/", { state: { scrollTo: id } });
  };

  const toTop = (e: MouseEvent<HTMLAnchorElement>) => {
    if (pathname !== "/") return;
    e.preventDefault();
    release(e);
    go(null);
    scrollTop();
  };

  // The compact pill's "next" button: on to the next section, or back to the top after the last one.
  const toNext = (e: MouseEvent<HTMLButtonElement>) => {
    release(e);
    if (nextId) {
      go(nextId);
      if (pathname === "/") scrollToId(nextId);
      else navigate("/", { state: { scrollTo: nextId } });
    } else {
      go(null);
      if (pathname === "/") scrollTop();
      else navigate("/");
    }
  };

  // A dot in the compact pill: jump straight to that section.
  const toDot = (e: MouseEvent<HTMLButtonElement>, id: string) => {
    release(e);
    go(id);
    if (pathname === "/") scrollToId(id);
    else navigate("/", { state: { scrollTo: id } });
  };

  const onResume = () => {
    setSaved(true);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <motion.div
      className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center px-3"
      initial={false}
      animate={{ y: away ? -96 : 0, opacity: away ? 0 : 1 }}
      transition={
        reduce
          ? { duration: 0 }
          : away
            ? { duration: 0.25, ease: [0.64, 0, 0.78, 0] }
            : { type: "spring", stiffness: 160, damping: 20 }
      }
      inert={away}
    >
      <motion.div className="relative" style={{ skewX: reduce ? 0 : skew }} animate={jelly}>
        <motion.nav
          aria-label="Main"
          className={`pointer-events-auto relative flex items-center gap-1 rounded-full border-2 border-ink py-1.5 pl-1.5 pr-2 transition-[background-color,color,box-shadow] duration-300 sm:gap-2 ${
            collapsed
              ? "bg-ink text-paper shadow-[3px_3px_0_0_var(--color-signal)]"
              : "bg-paper text-ink shadow-[3px_3px_0_0_var(--color-ink)]"
          }`}
          initial={{ y: -90, opacity: 0 }}
          animate={ready ? { y: 0, opacity: 1 } : { y: -90, opacity: 0 }}
          transition={{
            type: "spring",
            stiffness: 140,
            damping: 18,
            delay: fresh ? 0.5 : 0.9,
          }}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setHot(true);
          }}
          onPointerLeave={() => {
            setHot(false);
            setHoverId(null);
            offMag();
          }}
          onPointerMove={onMove}
          onPointerDown={onDown}
          onFocus={(e) => {
            if ((e.target as HTMLElement).matches(":focus-visible")) setFocused(true);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          {/* Cursor spotlight, the entrance glint and the press ripple */}
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ background: spot }}
            animate={{ opacity: hot && !reduce ? 1 : 0 }}
            transition={{ duration: 0.25 }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
          >
            <motion.span
              className="absolute -inset-y-2 left-0 w-1/3 -skew-x-12"
              style={{
                background:
                  "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.7), rgba(255,255,255,0))",
              }}
              initial={{ x: "-150%" }}
              animate={ready && !reduce ? { x: "450%" } : undefined}
              transition={{ duration: 1.1, delay: fresh ? 1.1 : 1.6, ease: "easeInOut" }}
            />
            {glint > 0 && collapsed && !reduce && (
              <motion.span
                key={glint}
                className="absolute -inset-y-2 left-0 w-1/4 -skew-x-12"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.35), rgba(255,255,255,0))",
                }}
                initial={{ x: "-150%" }}
                animate={{ x: "500%" }}
                transition={{ duration: 0.8, ease: "easeInOut" }}
              />
            )}
            {ripple && (
              <motion.span
                key={ripple.k}
                className="absolute h-10 w-10 rounded-full bg-signal/40"
                style={{ left: ripple.x - 20, top: ripple.y - 20 }}
                initial={{ scale: 0, opacity: 0.7 }}
                animate={{ scale: 9, opacity: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
            )}
          </span>

          {/* Brand: the progress ring with an orbiting dot, flips to an up arrow on hover */}
          <Link
            to="/"
            onClick={toTop}
            aria-label={`${SITE.name}, back to top`}
            className="relative block h-9 w-9 shrink-0"
            onPointerEnter={() => setBrandHover(true)}
            onPointerLeave={() => setBrandHover(false)}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible")) setBrandHover(true);
            }}
            onBlur={() => setBrandHover(false)}
          >
            <span className="relative block h-9 w-9" style={{ perspective: 300 }}>
              <motion.span
                className="absolute inset-0"
                style={{ transformStyle: "preserve-3d" }}
                animate={{ rotateY: brandHover && !reduce ? 180 : 0 }}
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 18 }}
              >
                <span className="absolute inset-0 grid place-items-center" style={face}>
                  <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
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
                    className="pointer-events-none absolute inset-0"
                    style={{ rotate: orbit, opacity: orbitOpacity }}
                  >
                    <span className="absolute -right-px top-1/2 -mt-[3px] h-1.5 w-1.5 rounded-full bg-signal shadow-[0_0_6px_var(--color-signal)]" />
                  </motion.span>
                  <span className="font-mono text-[10px] font-bold">{SITE.shortName}</span>
                </span>
                <span
                  className="absolute inset-0 grid place-items-center rounded-full bg-signal text-ink"
                  style={{ ...face, transform: "rotateY(180deg)" }}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </span>
              </motion.span>
            </span>
          </Link>

          {/* Compact mode: the current section (rolling as you scroll), a step counter, and a next button */}
          <motion.div
            className="overflow-hidden"
            initial={false}
            animate={{ width: collapsed ? "auto" : 0, opacity: collapsed ? 1 : 0 }}
            transition={reduce ? { duration: 0 } : spring}
            inert={!collapsed}
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={expand}
                aria-label={`Current section: ${label}. Show navigation`}
                className="flex items-center gap-2 whitespace-nowrap px-2 py-1.5 font-mono text-xs uppercase tracking-widest"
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
              </button>
              <span role="group" aria-label="Sections" className="hidden items-center sm:flex">
                {SPY.map((id, i) => {
                  const current = i === stepIndex;
                  const done = i < stepIndex;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={(e) => toDot(e, id)}
                      aria-label={`Go to ${NAMES[id]}`}
                      aria-current={current ? "location" : undefined}
                      className="grid h-5 place-items-center px-[3px]"
                    >
                      <motion.span
                        className={`block h-1.5 rounded-full ${
                          current ? "bg-signal" : done ? "bg-current opacity-70" : "bg-current opacity-30"
                        }`}
                        animate={{ width: current ? 18 : 6 }}
                        transition={reduce ? { duration: 0 } : spring}
                      />
                    </button>
                  );
                })}
              </span>
              <motion.button
                type="button"
                onClick={toNext}
                aria-label={nextId ? `Next section: ${nextName}` : "Back to top"}
                className="group grid h-7 w-7 shrink-0 place-items-center rounded-full bg-signal text-ink"
                whileHover={reduce ? undefined : { scale: 1.12 }}
                whileTap={reduce ? undefined : { scale: 0.88 }}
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
            </div>
          </motion.div>

          {/* Full mode: links with the sliding lens, clock, palette button and Resume */}
          <motion.div
            className="-m-2 flex items-center gap-1 overflow-hidden p-2 sm:gap-2"
            initial={false}
            animate={{ width: collapsed ? 0 : "auto", opacity: collapsed ? 0 : 1 }}
            transition={reduce ? { duration: 0 } : spring}
            inert={collapsed}
          >
            {LINKS.map((l, i) => (
              <NavItem
                key={l.id}
                link={l}
                index={i}
                on={lensId === l.id}
                hovering={hoverId === l.id}
                lensIsHover={lensIsHover}
                current={active === l.id}
                reduce={reduce}
                ready={ready}
                fresh={fresh}
                onGo={toSection}
                setHoverId={setHoverId}
              />
            ))}

            <Clock reduce={reduce} />

            <motion.button
              type="button"
              onClick={openPalette}
              aria-label="Open command palette"
              className="btn btn-ghost btn-sm hidden sm:inline-flex"
              animate={{ scale: kbd ? 0.9 : 1, y: kbd ? 2 : 0 }}
              whileTap={reduce ? undefined : { scale: 0.92, y: 2 }}
              transition={spring}
            >
              {shortcutHint}
            </motion.button>

            {SITE.resumeUrl && (
              <motion.span
                className="inline-flex"
                style={{ x: mx, y: my }}
                onPointerMove={onMag}
                onPointerLeave={offMag}
              >
                <a
                  href={SITE.resumeUrl}
                  download
                  onClick={onResume}
                  className="btn btn-primary btn-sm group"
                >
                  <span className="inline-flex items-center gap-1.5">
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
                  </span>
                </a>
              </motion.span>
            )}
          </motion.div>
        </motion.nav>

        {/* Preview card: appears under the pill while a link is hovered or focused by keyboard */}
        <AnimatePresence>
          {showCard && hovered && (
            <div
              key="card-wrap"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-full mt-3 flex justify-center"
            >
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={spring}
                className="w-60 overflow-hidden rounded-2xl border-2 border-ink bg-paper px-4 py-3 shadow-[3px_3px_0_0_var(--color-ink)]"
              >
                <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                  <motion.div
                    key={hovered.id}
                    custom={dir}
                    variants={slide}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={spring}
                    className="flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold uppercase tracking-widest">
                        {hovered.label}
                      </p>
                      <p className="mt-1 text-sm leading-snug opacity-70">{hovered.blurb}</p>
                    </div>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-signal text-ink">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}