import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";
import type { MouseEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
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
  Search,
  User,
  Wrench,
} from "lucide-react";
import { SITE } from "../content/site";
import { introFresh, useIntroReady } from "../lib/intro";
import { getLenis } from "../lib/lenis";
import { openPalette, shortcutHint } from "../lib/palette";
import { scrollToId } from "../lib/scrollTo";

/*
  Nav, dock edition
  -----------------
  A different idea from the pill: the navigation lives at the BOTTOM, like a dock.

  Desktop / tablet (mouse)
  - Icons grow as the cursor passes over them and push their neighbours apart (macOS-dock style).
    Hovering or keyboard-focusing an icon shows its name above it.
  - The active section has an orange tile and a dot. A thin orange line along the top edge of the
    dock fills as you read down the page.
  - Scrolling down tucks the dock away, leaving a small handle. Scrolling up, moving the mouse to the
    bottom edge, or clicking the handle brings it back.

  Phones / touch
  - No hover tricks. It becomes a tab bar at the bottom edge, in thumb reach, with icon + label for
    each section. The active tab has an orange tile that slides between tabs. It stays visible.
  - It respects the home-indicator area (needs `viewport-fit=cover` in index.html).

  Top corners (always)
  - Left: the brand circle (a progress ring that goes back to the top) and the local time.
  - Right: Search (opens the command palette) and Resume.
*/

/* ---------- Content you can edit ---------- */

const TIMEZONE = "Asia/Kolkata";
const CITY = "HYD";
const STATUS = "Available for internships and freelance work";

type Item = { id: string; name: string; short: string; Icon: LucideIcon };

// "top" is Home. Sections after it are the ones the scroll-spy watches, in page order.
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

const BASE = 42; // dock icon size at rest (px)
const PEAK = 62; // dock icon size right under the cursor
const REACH = 130; // how far from the cursor (px) icons still grow
const AWAY = 99999; // "the mouse is nowhere near"
const LOCK_MS = 1500; // after a click, the active tile stays on the target while the page scrolls
const PEEK_MS = 2600; // how long the dock stays after you scroll up
const EDGE_PX = 90; // moving the mouse this close to the bottom edge brings the dock back

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: TIMEZONE,
});

// The current time in ms. Only ever called from event handlers, never while rendering.
const stamp = () => Date.now();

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

// Local time chip beside the brand.
function TimeChip() {
  const { hh, mm, tick } = useClock();
  return (
    <span
      className="hidden h-9 items-center gap-2 rounded-full border-2 border-ink bg-paper px-3 font-mono text-[10px] uppercase tracking-widest text-ink sm:inline-flex"
      title={STATUS}
    >
      <span className="sr-only">
        {CITY} time {hh}:{mm}. {STATUS}.
      </span>
      <span aria-hidden="true" className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <span aria-hidden="true" className="tabular-nums">
        {CITY} {hh}
        <span style={{ opacity: tick ? 1 : 0.25, transition: "opacity 0.2s" }}>:</span>
        {mm}
      </span>
    </span>
  );
}

type DockItemProps = {
  item: Item;
  index: number;
  isActive: boolean;
  mobile: boolean;
  mouseX: ReturnType<typeof useMotionValue<number>>;
  reduce: boolean;
  ready: boolean;
  fresh: boolean;
  onGo: (e: MouseEvent<HTMLAnchorElement>, id: string) => void;
};

// One dock icon (desktop: magnifies near the cursor) or one tab (phones).
function DockItem({ item, index, isActive, mobile, mouseX, reduce, ready, fresh, onGo }: DockItemProps) {
  const { id, name, short, Icon } = item;
  const ref = useRef<HTMLAnchorElement>(null);
  const [tip, setTip] = useState(false);

  // Distance from the cursor to this icon's centre, turned into a size.
  const distance = useTransform(mouseX, (v) => {
    const r = ref.current?.getBoundingClientRect();
    return r ? v - (r.left + r.width / 2) : AWAY;
  });
  const sizeRaw = useTransform(distance, [-REACH, 0, REACH], [BASE, reduce ? BASE : PEAK, BASE]);
  const size = useSpring(sizeRaw, { mass: 0.1, stiffness: 180, damping: 14 });
  const iconScale = useTransform(size, [BASE, PEAK], [1, 1.35]);

  const href = id === "top" ? "/" : `/#${id}`;

  if (mobile) {
    return (
      <a
        ref={ref}
        href={href}
        onClick={(e) => onGo(e, id)}
        aria-current={isActive ? "location" : undefined}
        aria-label={name}
        className={`relative grid h-[52px] flex-1 touch-manipulation place-items-center rounded-xl transition-colors duration-200 ${
          isActive ? "text-ink" : "text-ink/70 active:bg-ink/10"
        }`}
      >
        {isActive && (
          <motion.span
            layoutId="dock-tab"
            aria-hidden="true"
            className="absolute inset-0 rounded-xl bg-signal"
            transition={reduce ? { duration: 0 } : spring}
          />
        )}
        <span className="relative flex flex-col items-center gap-0.5">
          <Icon className="h-5 w-5" aria-hidden="true" />
          <span className="font-mono text-[9px] uppercase leading-none tracking-wider">{short}</span>
        </span>
      </a>
    );
  }

  return (
    <motion.a
      ref={ref}
      href={href}
      onClick={(e) => onGo(e, id)}
      onPointerEnter={(e) => e.pointerType === "mouse" && setTip(true)}
      onPointerLeave={() => setTip(false)}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) setTip(true);
      }}
      onBlur={() => setTip(false)}
      aria-current={isActive ? "location" : undefined}
      aria-label={name}
      style={{ width: size, height: size }}
      initial={{ opacity: 0, y: 24 }}
      animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
      transition={{ ...spring, delay: (fresh ? 0.6 : 1) + index * 0.05 }}
      whileTap={reduce ? undefined : { scale: 0.9 }}
      className={`relative grid shrink-0 place-items-center rounded-xl transition-colors duration-200 ${
        isActive ? "bg-signal text-ink" : "text-ink hover:bg-ink/10"
      }`}
    >
      <motion.span style={{ scale: iconScale }} className="grid place-items-center">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </motion.span>

      {isActive && (
        <span
          aria-hidden="true"
          className="absolute -bottom-2 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-ink"
        />
      )}

      <AnimatePresence>
        {tip && (
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, y: 6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={spring}
            className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-paper shadow-[2px_2px_0_0_var(--color-signal)]"
          >
            {name}
          </motion.span>
        )}
      </AnimatePresence>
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
  // Phones use the tab bar. Matches Tailwind's `sm` breakpoint.
  const mobile = useMedia("(max-width: 639px)");

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  // A dot rides the brand's progress ring.
  const orbit = useTransform(progress, (v) => v * 360 - 90);
  const orbitOpacity = useTransform(progress, [0, 0.015], [0, 1]);

  // Where the mouse is (x), for the dock magnification.
  const mouseX = useMotionValue(AWAY);

  // The section the scroll-spy last found. Only meaningful on the home page.
  const [spyActive, setSpyActive] = useState<string | null>(null);
  const active = pathname === "/" ? spyActive : null;
  const [hot, setHot] = useState(false);
  const [focused, setFocused] = useState(false);
  const [peek, setPeek] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [kbd, setKbd] = useState(false);
  const [saved, setSaved] = useState(false);
  // True while a page transition is running: the nav slides out of sight.
  const [away, setAway] = useState(false);
  const peekTimer = useRef<number | undefined>(undefined);
  const savedTimer = useRef<number | undefined>(undefined);
  const scrolledRef = useRef(false);
  const lock = useRef<{ id: string | null; until: number } | null>(null);

  // Scrolled far enough to tuck the dock away; scrolling up brings it back for a moment.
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

  // Moving the mouse to the bottom edge of the screen brings the dock back for a moment.
  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== "mouse" || !scrolledRef.current || e.clientY < window.innerHeight - EDGE_PX) return;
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

  // Pressing the palette shortcut presses the Search button too.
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

  // The dock tucks away on scroll (desktop only; the phone tab bar always stays).
  const hidden = !mobile && !reduce && scrolled && !hot && !focused && !peek;

  const showHandle = () => {
    setPeek(true);
    window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setPeek(false), 3000);
  };

  // A click sends you on your way: the dock lets go of hover and focus so it can tuck away again.
  // Keyboard activation (detail 0) keeps focus where it is.
  const release = (e: MouseEvent<HTMLElement>) => {
    if (e.detail === 0) return;
    e.currentTarget.blur();
    setHot(false);
    setFocused(false);
    mouseX.set(AWAY);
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

  const toTop = (e: MouseEvent<HTMLAnchorElement>) => {
    if (pathname !== "/") return;
    e.preventDefault();
    release(e);
    go(null);
    scrollTop();
  };

  // Dock icons / tabs: "top" goes home, the rest go to their section.
  const onGo = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (id === "top") {
      if (pathname === "/") toTop(e);
      return; // on other pages the link's own href takes you home
    }
    e.preventDefault();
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

  const list = mobile ? ITEMS.slice(1) : ITEMS;

  return (
    <>
      {/* Top corners: brand + time on the left, Search + Resume on the right */}
      <motion.div
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-50 flex items-start justify-between px-3 [-webkit-tap-highlight-color:transparent] sm:top-4 sm:px-4"
        initial={false}
        animate={{ y: away ? -100 : 0, opacity: away ? 0 : 1 }}
        transition={reduce ? { duration: 0 } : away ? { duration: 0.25, ease: [0.64, 0, 0.78, 0] } : spring}
        inert={away}
      >
        <motion.div
          className="pointer-events-auto flex items-center gap-2"
          initial={{ y: -70, opacity: 0 }}
          animate={ready ? { y: 0, opacity: 1 } : { y: -70, opacity: 0 }}
          transition={{ type: "spring", stiffness: 140, damping: 18, delay: fresh ? 0.3 : 0.6 }}
        >
          <Link
            to="/"
            onClick={toTop}
            aria-label={`${SITE.name}, back to top`}
            className="group relative grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-[3px_3px_0_0_var(--color-ink)]"
          >
            <svg viewBox="0 0 36 36" className="absolute inset-0.5 -rotate-90" aria-hidden="true">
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
              className="pointer-events-none absolute inset-0.5"
              style={{ rotate: orbit, opacity: orbitOpacity }}
            >
              <span className="absolute -right-px top-1/2 -mt-[3px] h-1.5 w-1.5 rounded-full bg-signal shadow-[0_0_6px_var(--color-signal)]" />
            </motion.span>
            <span className="relative grid h-5 w-6 place-items-center overflow-hidden font-mono text-[10px] font-bold">
              <span className="transition-transform duration-200 group-hover:-translate-y-6">{SITE.shortName}</span>
              <ArrowUp
                className="absolute h-4 w-4 translate-y-6 text-signal transition-transform duration-200 group-hover:translate-y-0"
                aria-hidden="true"
              />
            </span>
          </Link>
          <TimeChip />
        </motion.div>

        <motion.div
          className="pointer-events-auto flex items-center gap-2"
          initial={{ y: -70, opacity: 0 }}
          animate={ready ? { y: 0, opacity: 1 } : { y: -70, opacity: 0 }}
          transition={{ type: "spring", stiffness: 140, damping: 18, delay: fresh ? 0.4 : 0.7 }}
        >
          <motion.button
            type="button"
            onClick={openPalette}
            aria-label="Open command palette"
            className="btn btn-ghost btn-sm touch-manipulation"
            animate={{ scale: kbd ? 0.9 : 1, y: kbd ? 2 : 0 }}
            whileTap={reduce ? undefined : { scale: 0.92, y: 2 }}
            transition={spring}
          >
            <Search className="h-4 w-4 sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline">{shortcutHint}</span>
          </motion.button>

          {SITE.resumeUrl && (
            <a
              href={SITE.resumeUrl}
              download
              onClick={onResume}
              className="btn btn-primary btn-sm group touch-manipulation"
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
                        <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </span>
            </a>
          )}
        </motion.div>
      </motion.div>

      {/* The dock (desktop) / tab bar (phones) */}
      <motion.div
        className={`pointer-events-none fixed z-50 flex justify-center [-webkit-tap-highlight-color:transparent] ${
          mobile
            ? "inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]"
            : "inset-x-0 bottom-4 px-3"
        }`}
        initial={false}
        animate={{ y: away ? 160 : hidden ? 130 : 0, opacity: away ? 0 : 1 }}
        transition={
          reduce
            ? { duration: 0 }
            : away
              ? { duration: 0.25, ease: [0.64, 0, 0.78, 0] }
              : { type: "spring", stiffness: 220, damping: 24 }
        }
        inert={away}
      >
        <motion.nav
          aria-label="Main"
          className={`pointer-events-auto relative flex rounded-2xl border-2 border-ink bg-paper text-ink shadow-[3px_3px_0_0_var(--color-ink)] ${
            mobile ? "w-full gap-0.5 p-1.5" : "h-[66px] items-end gap-1.5 px-2.5 pb-2"
          }`}
          initial={{ y: 120, opacity: 0 }}
          animate={ready ? { y: 0, opacity: 1 } : { y: 120, opacity: 0 }}
          transition={{ type: "spring", stiffness: 140, damping: 18, delay: fresh ? 0.45 : 0.85 }}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setHot(true);
          }}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" && !mobile) mouseX.set(e.clientX);
          }}
          onPointerLeave={() => {
            setHot(false);
            mouseX.set(AWAY);
          }}
          onFocus={(e) => {
            if ((e.target as HTMLElement).matches(":focus-visible")) setFocused(true);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          {/* Reading progress: a thin orange line along the top edge fills as you scroll */}
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute -top-0.5 left-4 right-4 h-[3px] rounded-full bg-signal"
            style={{ scaleX: progress, transformOrigin: "0% 50%" }}
          />

          {list.map((item, i) => (
            <DockItem
              key={item.id}
              item={item}
              index={i}
              isActive={item.id === "top" ? active === null : active === item.id}
              mobile={mobile}
              mouseX={mouseX}
              reduce={reduce}
              ready={ready}
              fresh={fresh}
              onGo={onGo}
            />
          ))}
        </motion.nav>
      </motion.div>

      {/* Handle: shown while the dock is tucked away. Click or tap to bring it back. */}
      <AnimatePresence>
        {hidden && !away && (
          <motion.button
            key="handle"
            type="button"
            onClick={showHandle}
            aria-label="Show navigation"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={spring}
            className="fixed bottom-1 left-1/2 z-50 grid h-6 w-20 -translate-x-1/2 touch-manipulation place-items-center"
          >
            <span className="block h-1.5 w-12 rounded-full border-2 border-ink bg-paper shadow-[2px_2px_0_0_var(--color-signal)]" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}