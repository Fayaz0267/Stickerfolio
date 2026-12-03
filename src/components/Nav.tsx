import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";
import type { MouseEvent } from "react";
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
  Briefcase,
  Check,
  Clock as ClockIcon,
  Download,
  Home,
  Layers,
  Mail,
  Search,
  User,
  Wrench,
  X,
} from "lucide-react";
import { SITE } from "../content/site";
import { introFresh, useIntroReady } from "../lib/intro";
import { getLenis } from "../lib/lenis";
import { openPalette } from "../lib/palette";
import { scrollToId } from "../lib/scrollTo";

/*
  Nav, one liquid drop
  --------------------
  There is no bar at all. The nav is a single ink-coloured drop at the bottom centre of the screen.

  Closed
  - The drop shows the icon of the section you are in, with a progress ring around it.
  - It is alive: three tiny bubbles orbit it, budding off and merging back in.
  - It reacts to scrolling: a second droplet trails behind it like inertia, stretching out of the
    drop when you scroll fast, and the drop wobbles when the section changes.

  Open (tap the drop, or press Enter)
  - The sections split off the drop and fly out into a fan above it. Search and Resume pop out to
    its left and right. While they travel they fuse with the drop and with each other (the goo
    filter), then settle as separate droplets. Closing sucks them back in.
  - Orange droplet = where you are. Tap one to go there. Tap outside, or press Esc, to close.

  Works the same on phones and desktop: it's tap/click only (no hover needed), the fan shrinks to fit
  narrow screens, and it sits above the home-indicator area (add `viewport-fit=cover` to the
  viewport meta tag in index.html).

  How the goo works: the filter blurs the shapes, sharpens the alpha so the blur turns into smooth
  bridges, then draws the ORIGINAL crisp graphic on top (feComposite "atop"), so icons and text
  stay sharp and only the gaps between droplets turn liquid. Tune with GOO_BLUR.
*/

/* ---------- Content you can edit ---------- */

type Item = { id: string; name: string; short: string; Icon: LucideIcon };

// "top" is Home. The rest are the sections the scroll-spy watches, in page order.
const ITEMS: Item[] = [
  { id: "top", name: "Home", short: "Home", Icon: Home },
  { id: "about", name: "About", short: "About", Icon: User },
  { id: "now", name: "Now", short: "Now", Icon: ClockIcon },
  { id: "expertise", name: "Expertise", short: "Skills", Icon: Wrench },
  { id: "work", name: "Work", short: "Work", Icon: Briefcase },
  { id: "process", name: "Process", short: "Process", Icon: Layers },
  { id: "contact", name: "Contact", short: "Contact", Icon: Mail },
];
const SPY = ITEMS.slice(1).map((i) => i.id);

/* ---------- Constants ---------- */

const GOO_BLUR = 6; // more = stickier, longer necks between droplets
const MAIN = 64; // the main drop's diameter
const SIDE = 44; // Search / Resume droplets
const ARC_FROM = 160; // the fan runs from this angle (degrees, 180 = straight left) ...
const ARC_TO = 20; // ... to this one (0 = straight right)
const LOCK_MS = 1500; // after a pick, the highlight stays on the target while the page scrolls

const fly = { type: "spring", stiffness: 210, damping: 16 } as const; // wobbly, for droplets
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

const rad = (deg: number) => (deg * Math.PI) / 180;

// The current time in ms. Only ever called from event handlers, never while rendering.
const stamp = () => Date.now();

// Freeze / unfreeze page scrolling (used while the fan is open).
const lockScroll = () => {
  getLenis()?.stop();
  document.documentElement.style.overflow = "hidden";
};
const unlockScroll = () => {
  document.documentElement.style.overflow = "";
  getLenis()?.start();
};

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

// Tiny bubbles that orbit the main drop, budding off and merging back in.
const BUBBLES = [
  { s: 13, from: 35, to: 47, spin: 9, bud: 3.2, start: 0 },
  { s: 9, from: 35, to: 50, spin: 6.5, bud: 2.4, start: 120 },
  { s: 7, from: 34, to: 52, spin: 11, bud: 4.1, start: 240 },
];

/* ---------- Pieces ---------- */

// The goo filter. Rendered once, referenced from CSS as url(#drop-goo).
function GooDefs() {
  return (
    <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden="true" focusable="false">
      <defs>
        <filter id="drop-goo" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation={GOO_BLUR} result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"
            result="goo"
          />
          {/* Crisp original on top of the liquid bridges, so icons and text stay sharp. */}
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    </svg>
  );
}

/* ---------- Nav ---------- */

export default function Nav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reduce = !!useReducedMotion();
  const ready = useIntroReady();
  const [fresh] = useState(introFresh);
  const vw = useViewportWidth();

  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const orbit = useTransform(progress, (v) => v * 360 - 90);
  const orbitOpacity = useTransform(progress, [0, 0.015], [0, 1]);

  // Scroll inertia: a droplet trails behind the main drop, stretching out when you scroll fast.
  const velocity = useVelocity(scrollY);
  const dragRaw = useTransform(velocity, [-2200, 0, 2200], [-34, 0, 34]);
  const dragY = useSpring(dragRaw, { stiffness: 110, damping: 9 });
  const stretch = useTransform(dragY, [-34, 0, 34], [1.12, 1, 1.12]);

  const wobble = useAnimationControls();

  // The section the scroll-spy last found. Only meaningful on the home page.
  const [spyActive, setSpyActive] = useState<string | null>(null);
  const active = pathname === "/" ? spyActive : null;
  const [menuOpen, setMenuOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  // True while a page transition is running: the drop slides out of sight.
  const [away, setAway] = useState(false);
  const savedTimer = useRef<number | undefined>(undefined);
  const lock = useRef<{ id: string | null; until: number } | null>(null);
  const open = menuOpen && !away;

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

  // PageTransition tells the nav when a transition starts and ends.
  useEffect(() => {
    const onTransition = (e: Event) => {
      setAway(!!(e as CustomEvent<{ active: boolean }>).detail?.active);
    };
    window.addEventListener("page-transition", onTransition);
    return () => window.removeEventListener("page-transition", onTransition);
  }, []);

  // While the fan is open: freeze the page behind it and let Esc close it.
  useEffect(() => {
    if (!open) return;
    lockScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockScroll();
      window.clearTimeout(savedTimer.current);
    };
  }, [open]);

  const currentId = active ?? "top";
  const Current = (ITEMS.find((i) => i.id === currentId) ?? ITEMS[0]).Icon;
  const currentName = ITEMS.find((i) => i.id === currentId)?.name ?? "Home";

  // The drop wobbles each time the section changes.
  const firstSection = useRef(true);
  useEffect(() => {
    if (firstSection.current) {
      firstSection.current = false;
      return;
    }
    if (reduce) return;
    wobble.start({
      scaleX: [1, 1.2, 0.9, 1.04, 1],
      scaleY: [1, 0.86, 1.1, 0.98, 1],
      transition: { duration: 0.6, ease: "easeOut" },
    });
  }, [currentId, reduce, wobble]);

  /* ----- Layout of the fan ----- */

  // Narrow phones get a smaller radius and smaller droplets so the fan always fits.
  const S = vw < 360 ? 46 : 52; // section droplet size
  const R = Math.min(158, (vw / 2 - 30 - S / 2) / Math.cos(rad(ARC_TO)));
  const W = Math.ceil(2 * R * Math.cos(rad(ARC_TO)) + S + 24);
  const H = Math.ceil(R + S / 2 + MAIN / 2 + 28);
  const cx = W / 2;
  const cy = H - MAIN / 2 - 4;
  const step = (ARC_FROM - ARC_TO) / (ITEMS.length - 1);
  const sideDx = MAIN / 2 + 10 + SIDE / 2;

  /* ----- Handlers ----- */

  const closeMenu = () => {
    if (!open) return;
    setMenuOpen(false);
    unlockScroll();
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

  // A droplet was picked: let the page scroll again straight away, then travel.
  const pick = (e: MouseEvent<HTMLElement>, id: string) => {
    e.preventDefault();
    closeMenu();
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

  /* ----- Droplet props shared by every flying droplet ----- */

  const flight = (dx: number, dy: number, i: number) => ({
    initial: reduce ? false : { x: -dx, y: dy, scale: 0.25, opacity: 0.6 },
    animate: { x: 0, y: 0, scale: 1, opacity: 1 },
    exit: reduce
      ? { opacity: 0 }
      : {
          x: -dx,
          y: dy,
          scale: 0.25,
          opacity: 0.6,
          transition: { type: "spring" as const, stiffness: 320, damping: 28, delay: (ITEMS.length - i) * 0.02 },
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
        className="pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] left-1/2 z-50 -translate-x-1/2 [-webkit-tap-highlight-color:transparent]"
        initial={false}
        animate={{ y: away ? 220 : 0, opacity: away ? 0 : 1 }}
        transition={
          reduce
            ? { duration: 0 }
            : away
              ? { duration: 0.25, ease: [0.64, 0, 0.78, 0] }
              : { type: "spring", stiffness: 160, damping: 20 }
        }
        inert={away}
      >
        {/* Everything in here is liquid. The drop-shadow outlines the merged shape in orange, so
            the drop reads on cream pages and on the dark Work panel alike. */}
        <nav
          aria-label="Main"
          className="relative"
          style={{
            width: W,
            height: H,
            filter: "url(#drop-goo) drop-shadow(3px 3px 0 var(--color-signal))",
          }}
        >
          {/* The trailing droplet: lags behind the drop when you scroll, then springs back in */}
          <motion.span
            aria-hidden="true"
            className="absolute rounded-full bg-ink"
            style={{ left: cx - 17, top: cy - 17, width: 34, height: 34, y: reduce ? 0 : dragY }}
          />

          {/* Bubbles that orbit the drop, budding off and merging back in */}
          {!reduce && (
            <motion.span
              aria-hidden="true"
              className="absolute block h-0 w-0"
              style={{ left: cx, top: cy }}
              initial={false}
              animate={{ scale: open || !ready ? 0 : 1 }}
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

          {/* The main drop. First in the DOM so keyboard users reach it first. */}
          <motion.div
            className="pointer-events-none absolute z-10"
            style={{ left: cx - MAIN / 2, top: cy - MAIN / 2, width: MAIN, height: MAIN, scaleY: reduce ? 1 : stretch }}
            animate={wobble}
          >
            <motion.button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={open ? "Close menu" : `Open menu. Current section: ${currentName}`}
              aria-expanded={open}
              aria-controls="drop-menu"
              initial={{ scale: 0 }}
              animate={{ scale: ready ? 1 : 0 }}
              transition={{ ...fly, delay: ready ? (fresh ? 0.5 : 0.9) : 0 }}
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
              <span className="relative grid h-6 w-6 place-items-center overflow-hidden" aria-hidden="true">
                <AnimatePresence mode="wait" initial={false}>
                  {open ? (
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

          {/* The droplets. They start inside the main drop and fly out along the fan. */}
          <AnimatePresence>
            {open && (
              <div key="fan" id="drop-menu" role="group" aria-label="Menu" className="absolute inset-0">
                {ITEMS.map((item, i) => {
                  const a = rad(ARC_FROM - i * step);
                  const dx = R * Math.cos(a);
                  const dy = R * Math.sin(a);
                  const isActive = item.id === "top" ? active === null : active === item.id;
                  const { Icon } = item;
                  return (
                    <motion.a
                      key={item.id}
                      href={item.id === "top" ? "/" : `/#${item.id}`}
                      onClick={(e) => pick(e, item.id)}
                      aria-label={item.name}
                      aria-current={isActive ? "location" : undefined}
                      style={{ left: cx + dx - S / 2, top: cy - dy - S / 2, width: S, height: S }}
                      whileTap={reduce ? undefined : { scale: 0.92 }}
                      className={`pointer-events-auto absolute grid touch-manipulation place-items-center rounded-full ${
                        isActive ? "bg-signal text-ink" : "bg-ink text-paper"
                      }`}
                      {...flight(dx, dy, i)}
                    >
                      <motion.span
                        className="flex flex-col items-center gap-0.5"
                        {...label(i)}
                      >
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        <span className="font-mono text-[8px] uppercase leading-none tracking-wider">
                          {item.short}
                        </span>
                      </motion.span>
                    </motion.a>
                  );
                })}

                {/* Search flies out to the left of the drop, Resume to the right */}
                <motion.button
                  type="button"
                  onClick={onSearch}
                  aria-label="Open command palette"
                  style={{ left: cx - sideDx - SIDE / 2, top: cy - SIDE / 2, width: SIDE, height: SIDE }}
                  whileTap={reduce ? undefined : { scale: 0.92 }}
                  className="pointer-events-auto absolute grid touch-manipulation place-items-center rounded-full bg-ink text-paper"
                  {...flight(-sideDx, 0, 1)}
                >
                  <motion.span {...label(1)}>
                    <Search className="h-[18px] w-[18px]" aria-hidden="true" />
                  </motion.span>
                </motion.button>

                {SITE.resumeUrl && (
                  <motion.a
                    href={SITE.resumeUrl}
                    download
                    onClick={onResume}
                    aria-label="Download resume"
                    style={{ left: cx + sideDx - SIDE / 2, top: cy - SIDE / 2, width: SIDE, height: SIDE }}
                    whileTap={reduce ? undefined : { scale: 0.92 }}
                    className="pointer-events-auto absolute grid touch-manipulation place-items-center rounded-full bg-signal text-ink"
                    {...flight(sideDx, 0, 2)}
                  >
                    <motion.span {...label(2)}>
                      {saved ? (
                        <Check className="h-[18px] w-[18px]" aria-hidden="true" />
                      ) : (
                        <Download className="h-[18px] w-[18px]" aria-hidden="true" />
                      )}
                    </motion.span>
                  </motion.a>
                )}
              </div>
            )}
          </AnimatePresence>
        </nav>
      </motion.div>

      {/* Tap-outside scrim. In a portal so `position: fixed` isn't affected by the nav's own
          transforms and filter. */}
      {createPortal(
        <AnimatePresence>
          {open && (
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
              className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[3px]"
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}