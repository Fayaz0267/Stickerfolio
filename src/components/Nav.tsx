import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import {
  ArrowUp,
  Briefcase,
  Check,
  Clock as ClockIcon,
  Download,
  Home,
  Layers,
  Mail,
  User,
  Wrench,
  X,
} from "lucide-react";
import { SITE } from "../content/site";
import { introFresh, useIntroReady } from "../lib/intro";
import { getLenis } from "../lib/lenis";
import { openPalette, shortcutHint } from "../lib/palette";
import { scrollToId } from "../lib/scrollTo";

/*
  Nav, liquid header
  ------------------
  The nav lives in the HEADER, and every button on it is a gooey blob.

  At the top of the page (the home section)
  - The full bar is shown: the brand drop, then one blob per section (Home, About, Work, ... the
    smaller the screen, the fewer), then Search and Resume.
  - The blobs react the moment the cursor touches them, no click needed: the blob swells, turns
    orange, leans toward the cursor and the letters roll. Because the blobs sit a few pixels apart,
    a swelling blob stretches and fuses with its neighbours.

  While you scroll
  - The links, Search and Resume melt into the brand drop. What is left is the drop (showing the icon
    of the current section) and a blob with the current section's NAME (Home, Work, ...) and a step
    counter. The drop trails a droplet behind it when you scroll fast, and wobbles when the section
    changes. Three tiny bubbles orbit the drop.
  - Scrolling up brings the full bar back for a moment.

  The fan (while the bar is melted)
  - Put the cursor on the drop or the name blob and the droplets split off and fall out in a fan
    below it right away, one droplet per section. They fuse with the drop and each
    other while they travel. Move the cursor away and they are sucked back in.
  - Click or tap the drop to pin the fan open (this is how it works on touch); tap outside or press
    Esc to close. Scrolling closes it.

  Phones: the bar is always the melted version (drop + section name), because seven links don't fit.
  Everything is reachable through the fan. It respects the notch / status bar (add
  `viewport-fit=cover` to the viewport meta tag in index.html).

  How the goo works: the filter blurs the shapes, sharpens the alpha so the blur turns into smooth
  bridges, then draws the ORIGINAL crisp graphic on top (feComposite "atop"), so text and icons stay
  sharp and only the gaps between blobs turn liquid. Tune with GOO_BLUR and GAP.

  New in this version
  - Drips: hover a blob on the bar and a drop of orange forms under it, stretches away from it and
    falls. Because it is inside the goo filter, it pinches off like real liquid.
  - Squish: pressing a blob squashes it flat for a moment, like a water balloon.
  - Flash: when the section changes, the name blob lights up orange for a moment so you notice it.
  - The back-to-top droplet: once you have scrolled down and the bar has melted, a small droplet buds
    off the left of the drop. Click it to go back to the top.
  - Lighter on the GPU: the three orbiting bubbles only run while the bar is melted, so the goo filter
    is not redrawn every frame at the top of the page. (The goo filter has to repaint whenever
    anything inside it moves, so keep endless animations out of it.)
*/

/* ---------- Content you can edit ---------- */

type Item = { id: string; name: string; short: string; Icon: LucideIcon; bar: string };

// "top" is Home. The rest are the sections the scroll-spy watches, in page order.
// `bar` says on which screens the section gets its own blob in the full bar.
const ITEMS: Item[] = [
  { id: "top", name: "Home", short: "Home", Icon: Home, bar: "hidden sm:flex" },
  { id: "about", name: "About", short: "About", Icon: User, bar: "hidden sm:flex" },
  { id: "now", name: "Now", short: "Now", Icon: ClockIcon, bar: "hidden xl:flex" },
  { id: "expertise", name: "Expertise", short: "Skills", Icon: Wrench, bar: "hidden xl:flex" },
  { id: "work", name: "Work", short: "Work", Icon: Briefcase, bar: "hidden sm:flex" },
  { id: "process", name: "Process", short: "Process", Icon: Layers, bar: "hidden xl:flex" },
  { id: "contact", name: "Contact", short: "Contact", Icon: Mail, bar: "hidden sm:flex" },
];
const SPY = ITEMS.slice(1).map((i) => i.id);
// The droplets in the fan. Expertise is left out so the fan stays small (it is still in the full bar).
const FAN = ITEMS.filter((i) => i.id !== "expertise");

/* ---------- Constants ---------- */

const GOO_BLUR = 6; // more = stickier, longer necks between blobs
const GAP = 6; // px between blobs on the bar (close enough that they fuse)
const MAIN = 56; // the brand drop's diameter
const LOCK_MS = 1500; // after a pick, the highlight stays on the target while the page scrolls
const PEEK_MS = 3000; // how long the full bar stays after you scroll up
const CLOSE_MS = 450; // the fan waits this long after the cursor leaves the whole menu before closing
const FLASH_MS = 700; // how long the name blob stays lit after the section changes

const fly = { type: "spring", stiffness: 210, damping: 16 } as const; // wobbly, for blobs
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

const roll = {
  enter: (d: number) => ({ y: d > 0 ? "100%" : "-100%", opacity: 0 }),
  center: { y: "0%", opacity: 1 },
  exit: (d: number) => ({ y: d > 0 ? "-100%" : "100%", opacity: 0 }),
};

const rad = (deg: number) => (deg * Math.PI) / 180;
const pad = (n: number) => String(n).padStart(2, "0");

// The current time in ms. Only ever called from event handlers, never while rendering.
const stamp = () => Date.now();

// Tiny bubbles that orbit the brand drop, budding off and merging back in.
const BUBBLES = [
  { s: 12, from: 31, to: 42, spin: 9, bud: 3.2, start: 0 },
  { s: 8, from: 31, to: 45, spin: 6.5, bud: 2.4, start: 120 },
  { s: 6, from: 30, to: 46, spin: 11, bud: 4.1, start: 240 },
];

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

// Window width, so the fan can shrink to fit small phones.
function useViewportWidth() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("resize", cb);
      return () => window.removeEventListener("resize", cb);
    },
    () => window.innerWidth,
    () => 390,
  );
}

/* ---------- Pieces ---------- */

// The goo filter. Rendered once, referenced from CSS as url(#header-goo).
function GooDefs() {
  return (
    <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden="true" focusable="false">
      <defs>
        <filter id="header-goo" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation={GOO_BLUR} result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"
            result="goo"
          />
          {/* Crisp original on top of the liquid bridges, so text and icons stay sharp. */}
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    </svg>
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

type BlobProps = {
  open: boolean; // false: the blob melts to zero width (into its neighbour)
  reduce: boolean;
  delay?: number;
  display?: string; // responsive display classes, e.g. "hidden sm:flex"
  tone?: "ink" | "signal"; // resting colour
  lit?: boolean; // forced orange, e.g. the current section
  drip?: boolean; // hover makes a drop form underneath and fall (the bar's blobs, not the name blob)
  onHoverChange?: (hovering: boolean) => void;
  className?: string;
  children: ReactNode | ((hovering: boolean) => ReactNode);
};

// One gooey bar button. On hover (mouse only) it swells, turns orange and leans toward the cursor,
// which stretches it into its neighbours through the goo filter. A drop can form under it and fall.
function Blob({
  open,
  reduce,
  delay = 0,
  display = "flex",
  tone = "ink",
  lit = false,
  drip = true,
  onHoverChange,
  className = "",
  children,
}: BlobProps) {
  const [hover, setHover] = useState(false);
  const lx = useMotionValue(0);
  const ly = useMotionValue(0);
  const x = useSpring(lx, { stiffness: 260, damping: 16 });
  const y = useSpring(ly, { stiffness: 260, damping: 16 });
  const orange = tone === "signal" || lit || hover;

  return (
    <motion.div
      // Clip left/right (so content can't spill while the blob is narrow) but let the swell and
      // drips hang out of the top and bottom.
      style={{ clipPath: "inset(-24px 0px -24px 0px)", x, y }}
      className={`pointer-events-auto relative shrink-0 items-center whitespace-nowrap rounded-full transition-colors duration-150 ${display} ${
        orange ? "bg-signal text-ink" : "bg-ink text-paper"
      } ${className}`}
      initial={false}
      animate={{ width: open ? "auto" : 0, marginLeft: open ? GAP : 0, scale: hover && !reduce ? 1.12 : 1 }}
      whileTap={reduce || !open ? undefined : { scaleX: 1.1, scaleY: 0.86 }}
      transition={reduce ? { duration: 0 } : { ...fly, delay: open ? delay : 0 }}
      inert={!open}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        setHover(true);
        onHoverChange?.(true);
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        lx.set(Math.max(-7, Math.min(7, (e.clientX - (r.left + r.width / 2)) * 0.28)));
        ly.set(Math.max(-6, Math.min(6, (e.clientY - (r.top + r.height / 2)) * 0.35)));
      }}
      onPointerLeave={() => {
        setHover(false);
        lx.set(0);
        ly.set(0);
        onHoverChange?.(false);
      }}
    >
      {typeof children === "function" ? children(hover) : children}

      {/* The drip: a drop forms under the blob, stretches away from it and falls. It only runs while
          the cursor is on the blob, so nothing animates forever. */}
      {drip && hover && !reduce && open && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-full -ml-1.5 -mt-2 h-3 w-3 rounded-full bg-signal"
          initial={{ y: 0, scale: 0.3, opacity: 1 }}
          animate={{ y: [0, 4, 20], scale: [0.3, 1, 0.35], opacity: [1, 1, 0] }}
          transition={{ duration: 1.15, repeat: Infinity, ease: "easeIn", times: [0, 0.4, 1] }}
        />
      )}
    </motion.div>
  );
}

/* ---------- Nav ---------- */

export default function Nav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reduce = !!useReducedMotion();
  const ready = useIntroReady();
  const [fresh] = useState(introFresh);
  const mobile = useMedia("(max-width: 639px)");
  const vw = useViewportWidth();

  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const orbit = useTransform(progress, (v) => v * 360 - 90);
  const orbitOpacity = useTransform(progress, [0, 0.015], [0, 1]);

  // Scroll inertia: a droplet trails behind the drop, stretching out when you scroll fast.
  const velocity = useVelocity(scrollY);
  const dragRaw = useTransform(velocity, [-2200, 0, 2200], [-32, 0, 32]);
  const dragY = useSpring(dragRaw, { stiffness: 110, damping: 9 });

  const wobble = useAnimationControls();

  // The section the scroll-spy last found. Only meaningful on the home page.
  const [spyActive, setSpyActive] = useState<string | null>(null);
  const active = pathname === "/" ? spyActive : null;
  const [scrolled, setScrolled] = useState(false);
  const [peek, setPeek] = useState(false);
  const [focused, setFocused] = useState(false);
  // "hover" = open because the cursor is on the drop; "pinned" = opened by click/tap.
  const [menu, setMenu] = useState<"closed" | "hover" | "pinned">("closed");
  const [saved, setSaved] = useState(false);
  const [kbd, setKbd] = useState(false);
  // True while a page transition is running: the nav slides out of sight.
  const [away, setAway] = useState(false);
  // After the intro has played, blobs no longer wait their turn.
  const [settled, setSettled] = useState(false);
  const peekTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);
  const savedTimer = useRef<number | undefined>(undefined);
  const lock = useRef<{ id: string | null; until: number } | null>(null);

  // Scrolled far enough to melt the bar; scrolling up brings the full bar back for a moment.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 160);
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
      window.clearTimeout(closeTimer.current);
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

  // Phones always use the melted bar; on larger screens it melts once you scroll.
  const compact = mobile || (!reduce && scrolled && !peek && !focused);
  const open = menu !== "closed" && compact && !away;

  // While the fan is open: Esc closes it, and so does scrolling.
  useEffect(() => {
    if (!open) return;
    const y0 = window.scrollY;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu("closed");
    };
    const onScroll = () => {
      if (Math.abs(window.scrollY - y0) > 40) setMenu("closed");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  const currentId = active ?? "top";
  const currentItem = ITEMS.find((i) => i.id === currentId) ?? ITEMS[0];
  const Current = currentItem.Icon;
  const step = active ? SPY.indexOf(active) + 1 : 0;

  // Which way the section name rolls (previous step kept in state, updated while rendering).
  const [stepState, setStepState] = useState({ step, dir: 1 });
  if (stepState.step !== step) {
    setStepState({ step, dir: step >= stepState.step ? 1 : -1 });
  }
  const stepDir = stepState.dir;

  // The name blob lights up for a moment each time the section changes (state updated while
  // rendering, like the step above, and cleared by a timer).
  const [flashFor, setFlashFor] = useState(currentId);
  const [flash, setFlash] = useState(false);
  if (flashFor !== currentId) {
    setFlashFor(currentId);
    setFlash(true);
  }
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(false), FLASH_MS);
    return () => window.clearTimeout(t);
  }, [flash]);

  // The drop wobbles each time the section changes.
  const firstSection = useRef(true);
  useEffect(() => {
    if (firstSection.current) {
      firstSection.current = false;
      return;
    }
    if (reduce) return;
    wobble.start({
      scaleX: [1, 1.18, 0.92, 1.04, 1],
      scaleY: [1, 0.88, 1.1, 0.98, 1],
      transition: { duration: 0.6, ease: "easeOut" },
    });
  }, [currentId, reduce, wobble]);

  /* ----- Layout of the fan (it hangs below the bar) ----- */

  const S = mobile ? (vw < 360 ? 40 : 42) : 46; // droplet size
  const A0 = mobile ? 205 : 210; // the fan runs from this angle ...
  const A1 = mobile ? 335 : 330; // ... to this one (270 = straight down)
  const R = mobile ? Math.min(125, (vw / 2 - 10 - S / 2) / Math.cos(rad(25))) : 135; // smaller = closer to the nav
  const WW = Math.min(vw - 16, 960);
  const HH = Math.ceil(MAIN / 2 + R + S / 2 + 24);
  const cx = WW / 2;
  const cy = MAIN / 2;
  const step2 = (A1 - A0) / (FAN.length - 1);
  // Invisible hover zone behind the whole fan, so the empty gaps between droplets count as
  // "still on the menu" and don't close it while the cursor travels across them.
  const zoneHalf = Math.min(cx, R * Math.abs(Math.cos(rad(A0))) + S / 2 + 14);
  const zoneTop = MAIN - 12;

  /* ----- Handlers ----- */

  const closeMenu = () => {
    window.clearTimeout(closeTimer.current);
    setMenu("closed");
  };

  // The cursor is on the drop / name blob / a fan droplet: open the fan right away.
  const hoverIn = () => {
    window.clearTimeout(closeTimer.current);
    setMenu((m) => (m === "pinned" ? m : "hover"));
  };
  const hoverOut = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setMenu((m) => (m === "hover" ? "closed" : m)), CLOSE_MS);
  };

  // Click / tap: pin the fan open, or close it if it is already pinned.
  const togglePin = () => {
    window.clearTimeout(closeTimer.current);
    setMenu((m) => (m === "pinned" ? "closed" : "pinned"));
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

  // A blob was picked: close the fan, release hover/focus so the bar can melt again, then travel.
  const pick = (e: MouseEvent<HTMLElement>, id: string) => {
    e.preventDefault();
    closeMenu();
    if (e.detail !== 0) {
      e.currentTarget.blur();
      setFocused(false);
    }
    if (id === "top") {
      go(null);
      if (pathname === "/") scrollTop();
      else navigate("/");
      return;
    }
    go(id);
    if (pathname === "/") scrollToId(id);
    else navigate("/", { state: { scrollTo: id } });
  };

  const onSearch = () => {
    closeMenu();
    openPalette();
  };

  const onResume = () => {
    setSaved(true);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1800);
  };

  // While the intro plays the blobs pour out one after another; afterwards they react instantly.
  const d = (i: number) => (settled ? 0 : (fresh ? 0.45 : 0.9) + i * 0.08);
  const showFull = ready && !compact;
  const showCompact = ready && compact;
  // The back-to-top droplet: only on the home page, once you have scrolled and the bar has melted.
  const showUp = ready && compact && scrolled && !open && pathname === "/" && !away;

  const bar =
    "inline-flex h-11 touch-manipulation items-center px-4 font-mono text-xs uppercase tracking-widest";

  // How a droplet flies out of the bar's centre to its place in the fan, and back.
  const flight = (dx: number, dy: number, i: number) => ({
    initial: reduce ? false : { x: -dx, y: -dy, scale: 0.25, opacity: 0.6 },
    animate: { x: 0, y: 0, scale: 1, opacity: 1 },
    exit: reduce
      ? { opacity: 0 }
      : {
          x: -dx,
          y: -dy,
          scale: 0.25,
          opacity: 0.6,
          transition: { type: "spring" as const, stiffness: 320, damping: 28, delay: (FAN.length - i) * 0.02 },
        },
    transition: reduce ? { duration: 0 } : { ...fly, delay: 0.03 + i * 0.045 },
  });
  const label = (i: number) => ({
    initial: reduce ? false : { opacity: 0 },
    animate: { opacity: 1, transition: { delay: reduce ? 0 : 0.28 + i * 0.045 } },
    exit: { opacity: 0, transition: { duration: 0.08 } },
  });

  return (
    <>
      <GooDefs />

      <motion.div
        className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-50 -translate-x-1/2 [-webkit-tap-highlight-color:transparent] sm:top-4"
        initial={false}
        animate={{ y: away ? -180 : 0, opacity: away ? 0 : 1 }}
        transition={
          reduce
            ? { duration: 0 }
            : away
              ? { duration: 0.25, ease: [0.64, 0, 0.78, 0] }
              : { type: "spring", stiffness: 160, damping: 20 }
        }
        inert={away}
      >
        {/* Everything in here is liquid. The drop-shadow outlines the merged shape in orange so it
            reads on cream pages and on the dark Work panel alike. */}
        <nav
          aria-label="Main"
          className="relative"
          style={{
            width: WW,
            height: HH,
            filter: "url(#header-goo) drop-shadow(3px 3px 0 var(--color-signal))",
          }}
          onFocus={(e) => {
            if ((e.target as HTMLElement).matches(":focus-visible")) setFocused(true);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          {/* The bar: the brand drop, then the blobs. They melt into the drop when you scroll. */}
          <motion.div
            className="absolute inset-x-0 top-0 flex items-center justify-center"
            style={{ height: MAIN }}
            initial={{ y: -90, opacity: 0 }}
            animate={ready ? { y: 0, opacity: 1 } : { y: -90, opacity: 0 }}
            transition={{ type: "spring", stiffness: 140, damping: 16, delay: fresh ? 0.3 : 0.7 }}
          >
            {/* Brand drop: ring, orbiting bubbles, trailing droplet */}
            <motion.div
              className="pointer-events-none relative z-10 shrink-0"
              style={{ width: MAIN, height: MAIN }}
              animate={wobble}
            >
              {/* trailing droplet */}
              <motion.span
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 -ml-4 -mt-4 h-8 w-8 rounded-full bg-ink"
                style={{ y: reduce ? 0 : dragY }}
              />
              {/* orbiting bubbles: only while the bar is melted, so the goo filter is not redrawn
                  every frame at the top of the page */}
              {!reduce && compact && ready && (
                <motion.span
                  aria-hidden="true"
                  className="absolute left-1/2 top-1/2 block h-0 w-0"
                  initial={{ scale: 0 }}
                  animate={{ scale: open ? 0 : 1 }}
                  transition={fly}
                >
                  {BUBBLES.map((b, i) => (
                    <motion.span
                      key={i}
                      className="absolute block h-0 w-0"
                      initial={{ rotate: b.start }}
                      animate={{ rotate: b.start + 360 }}
                      transition={{ duration: b.spin, repeat: Infinity, ease: "linear" }}
                    >
                      <motion.span
                        className="absolute rounded-full bg-ink"
                        style={{ width: b.s, height: b.s, left: -b.s / 2, top: -b.s / 2 }}
                        animate={{ x: [b.from, b.to, b.from] }}
                        transition={{ duration: b.bud, repeat: Infinity, ease: "easeInOut" }}
                      />
                    </motion.span>
                  ))}
                </motion.span>
              )}

              {/* The back-to-top droplet: buds off the left of the drop once you have scrolled */}
              <AnimatePresence>
                {showUp && (
                  <motion.button
                    key="up"
                    type="button"
                    onClick={(e) => pick(e, "top")}
                    aria-label="Back to top"
                    initial={reduce ? false : { x: 30, scale: 0 }}
                    animate={{ x: 0, scale: 1 }}
                    exit={reduce ? { opacity: 0 } : { x: 30, scale: 0 }}
                    transition={reduce ? { duration: 0 } : fly}
                    whileHover={reduce ? undefined : { scale: 1.12 }}
                    whileTap={reduce ? undefined : { scale: 0.88 }}
                    className="pointer-events-auto absolute right-full top-1/2 -mr-1.5 -mt-4 grid h-8 w-8 touch-manipulation place-items-center rounded-full bg-ink text-paper transition-colors duration-150 hover:bg-signal hover:text-ink"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </motion.button>
                )}
              </AnimatePresence>

              <motion.button
                type="button"
                // Full bar: the drop takes you home. Melted bar: it opens the fan.
                onClick={(e) => (compact ? togglePin() : pick(e, "top"))}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse" && compact) hoverIn();
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse" && compact) hoverOut();
                }}
                aria-label={
                  compact
                    ? open
                      ? "Close menu"
                      : `Open menu. Current section: ${currentItem.name}`
                    : `${SITE.name}, back to top`
                }
                aria-expanded={compact ? open : undefined}
                aria-controls={compact ? "header-fan" : undefined}
                initial={{ scale: 0 }}
                animate={{ scale: ready ? 1 : 0 }}
                transition={{ ...fly, delay: ready ? (fresh ? 0.4 : 0.8) : 0 }}
                whileTap={reduce ? undefined : { scale: 0.9 }}
                className="pointer-events-auto relative grid h-full w-full touch-manipulation place-items-center rounded-full bg-ink text-paper"
              >
                <svg viewBox="0 0 36 36" className="absolute inset-1.5 -rotate-90" aria-hidden="true">
                  <circle cx="18" cy="18" r="16" className="fill-none stroke-current" strokeOpacity="0.2" strokeWidth="2" />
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
                  className="pointer-events-none absolute inset-1.5"
                  style={{ rotate: orbit, opacity: orbitOpacity }}
                >
                  <span className="absolute -right-px top-1/2 -mt-[3px] h-1.5 w-1.5 rounded-full bg-signal" />
                </motion.span>
                <span className="relative grid h-6 w-7 place-items-center overflow-hidden" aria-hidden="true">
                  <AnimatePresence mode="wait" initial={false}>
                    {!compact ? (
                      <motion.span
                        key="mark"
                        initial={{ y: 16, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -16, opacity: 0 }}
                        transition={spring}
                        className="font-mono text-[10px] font-bold"
                      >
                        {SITE.shortName}
                      </motion.span>
                    ) : open ? (
                      <motion.span
                        key="x"
                        initial={{ rotate: -90, scale: 0 }}
                        animate={{ rotate: 0, scale: 1 }}
                        exit={{ rotate: 90, scale: 0 }}
                        transition={spring}
                        className="text-signal"
                      >
                        <X className="h-5 w-5" />
                      </motion.span>
                    ) : (
                      <motion.span
                        key={currentId}
                        initial={{ y: 16, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -16, opacity: 0 }}
                        transition={spring}
                      >
                        <Current className="h-5 w-5" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </motion.button>
            </motion.div>

            {/* One gooey blob per section in the full bar */}
            {ITEMS.map((item, i) => (
              <Blob
                key={item.id}
                open={showFull}
                reduce={reduce}
                delay={d(i)}
                display={item.bar}
                lit={item.id === "top" ? active === null : active === item.id}
              >
                {(hover) => (
                  <a
                    href={item.id === "top" ? "/" : `/#${item.id}`}
                    onClick={(e) => pick(e, item.id)}
                    aria-current={(item.id === "top" ? active === null : active === item.id) ? "location" : undefined}
                    className={bar}
                  >
                    <span className="sr-only">{item.name}</span>
                    <Roll text={item.short} on={hover} reduce={reduce} />
                  </a>
                )}
              </Blob>
            ))}

            {/* Search blob */}
            <Blob open={showFull} reduce={reduce} delay={d(ITEMS.length)} display="hidden md:flex">
              <motion.button
                type="button"
                onClick={onSearch}
                aria-label="Open command palette"
                className={bar}
                animate={{ scale: kbd ? 0.9 : 1 }}
                whileTap={reduce ? undefined : { scale: 0.92 }}
                transition={spring}
              >
                {shortcutHint}
              </motion.button>
            </Blob>

            {/* Resume blob */}
            {SITE.resumeUrl && (
              <Blob open={showFull} reduce={reduce} delay={d(ITEMS.length + 1)} display="hidden sm:flex" tone="signal">
                {(hover) => (
                  <a href={SITE.resumeUrl} download onClick={onResume} className={`${bar} gap-1.5`}>
                    <Roll text="Resume" on={hover} reduce={reduce} />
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
                            <Download className="h-3.5 w-3.5" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                  </a>
                )}
              </Blob>
            )}

            {/* The melted bar's name blob: the current section, rolling, with a step counter.
                Hover it (or tap it) to open the fan. It lights up for a moment when the section changes. */}
            <Blob
              open={showCompact}
              reduce={reduce}
              delay={d(0)}
              lit={flash && !reduce}
              drip={false}
              onHoverChange={(h) => (h ? hoverIn() : hoverOut())}
            >
              <button
                type="button"
                onClick={togglePin}
                aria-label={`Current section: ${currentItem.name}. ${open ? "Close" : "Open"} menu`}
                className="flex h-11 touch-manipulation items-center gap-2 px-4 font-mono text-xs uppercase tracking-widest"
              >
                <span className="relative block h-4 overflow-hidden">
                  <AnimatePresence mode="popLayout" initial={false} custom={stepDir}>
                    <motion.span
                      key={currentItem.name}
                      custom={stepDir}
                      variants={roll}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="block leading-4"
                      transition={spring}
                    >
                      {currentItem.name}
                    </motion.span>
                  </AnimatePresence>
                </span>
                <span aria-hidden="true" className="flex items-center text-[10px] tracking-widest opacity-70">
                  <Odo value={pad(step)} dir={stepDir} />
                  <span>/{pad(SPY.length)}</span>
                </span>
              </button>
            </Blob>
          </motion.div>

          {/* The fan: droplets leave the bar's centre and fall out below it. */}
          <AnimatePresence>
            {open && (
              <div key="fan" id="header-fan" role="group" aria-label="Menu" className="absolute inset-0">
                {/* Hover-safe zone: transparent, covers the gaps between droplets and the space
                    between the bar and the fan. Leaving it (not a single droplet) closes the fan. */}
                <div
                  aria-hidden="true"
                  className="pointer-events-auto absolute"
                  style={{ left: cx - zoneHalf, top: zoneTop, width: zoneHalf * 2, height: HH - zoneTop }}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") hoverIn();
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === "mouse") hoverOut();
                  }}
                />
                {FAN.map((item, i) => {
                  const a = rad(A0 + i * step2);
                  const dx = R * Math.cos(a);
                  const dy = -R * Math.sin(a); // positive = down
                  const isActive = item.id === "top" ? active === null : active === item.id;
                  const { Icon } = item;
                  return (
                    <motion.a
                      key={item.id}
                      href={item.id === "top" ? "/" : `/#${item.id}`}
                      onClick={(e) => pick(e, item.id)}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse") hoverIn();
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === "mouse") hoverOut();
                      }}
                      aria-label={item.name}
                      aria-current={isActive ? "location" : undefined}
                      style={{ left: cx + dx - S / 2, top: cy + dy - S / 2, width: S, height: S }}
                      whileHover={reduce ? undefined : { scale: 1.15 }}
                      whileTap={reduce ? undefined : { scale: 0.92 }}
                      className={`pointer-events-auto absolute grid touch-manipulation place-items-center rounded-full transition-colors duration-150 hover:bg-signal hover:text-ink ${
                        isActive ? "bg-signal text-ink" : "bg-ink text-paper"
                      }`}
                      {...flight(dx, dy, i)}
                    >
                      <motion.span className="flex flex-col items-center gap-0.5" {...label(i)}>
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        <span className="font-mono text-[8px] uppercase leading-none tracking-wider">{item.short}</span>
                      </motion.span>
                    </motion.a>
                  );
                })}
              </div>
            )}
          </AnimatePresence>
        </nav>
      </motion.div>

      {/* Tap-outside scrim, only while the fan is pinned open. In a portal so `position: fixed`
          isn't affected by the nav's own transforms and filter. */}
      {createPortal(
        <AnimatePresence>
          {open && menu === "pinned" && (
            <motion.button
              key="scrim"
              type="button"
              tabIndex={-1}
              aria-label="Close menu"
              onClick={closeMenu}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[3px]"
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}