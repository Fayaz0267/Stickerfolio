import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUp,
  CalendarDays,
  Check,
  Compass,
  CornerDownLeft,
  Copy,
  Download,
  FolderOpen,
  Mail,
  Search,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CASE_STUDIES, LIGHT_PROJECTS, SITE } from "../content/site";
import { useIntroReady } from "../lib/intro";
import { getLenis } from "../lib/lenis";
import { PALETTE_EVENT } from "../lib/palette";
import { scrollToId } from "../lib/scrollTo";
import { FaceSticker, StarSticker } from "./stickers/shapes";

/*
  Command palette, redesigned
  ---------------------------
  - The "Turn 3D effects on/off" command is gone.
  - Results are grouped under small headings (Navigate, Projects, Links, Actions), each with an icon.
  - One orange highlight slides between rows as you move, and the matching letters are marked.
  - The panel pops in with a little tilt, rows rise in one after another, and a tape label and a
    sticker are stuck to its corners.
  - The footer shows keycaps and how many results there are. An empty search shows a face.
  - The toast has a tick and a bar that counts down.
  Keyboard, focus, scroll locking and the Ctrl/Cmd+K shortcut work as before.
*/

type Command = {
  id: string;
  label: string;
  group: string;
  keywords?: string;
  icon?: LucideIcon;
  run: () => string | void;
};

const GROUP_ORDER = ["Navigate", "Projects", "Links", "Actions"];
const GROUP_ICON: Record<string, LucideIcon> = {
  Navigate: Compass,
  Projects: FolderOpen,
  Links: Sparkles,
  Actions: Sparkles,
};

const TOAST_MS = 1800;

/** Marks the part of a label that matches the search. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const at = text.toLowerCase().indexOf(q.toLowerCase());
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded bg-ink px-0.5 text-paper">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}

const keycap =
  "rounded-md border-2 border-ink bg-paper px-1.5 py-0.5 font-mono text-[10px] leading-none text-ink";

export default function CommandPalette() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reduce = !!useReducedMotion();
  const ready = useIntroReady();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const commands = useMemo<Command[]>(() => {
    const goSection = (id: string) => () => {
      if (pathname === "/") scrollToId(id);
      else navigate("/", { state: { scrollTo: id } });
    };
    const goTop = () => {
      if (pathname !== "/") {
        navigate("/");
        return;
      }
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(0, { duration: 1.4 });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    };
    const openUrl = (url: string) => () => {
      window.open(url, "_blank", "noopener,noreferrer");
    };

    const list: Command[] = [
      { id: "top", label: "Go to top", group: "Navigate", keywords: "home hero", icon: ArrowUp, run: goTop },
      { id: "work", label: "Go to work", group: "Navigate", keywords: "projects", run: goSection("work") },
      { id: "contact", label: "Go to contact", group: "Navigate", keywords: "hello tv message", run: goSection("contact") },
      { id: "about", label: "Go to about", group: "Navigate", keywords: "me who", run: goSection("about") },
    ];

    CASE_STUDIES.forEach((c) =>
      list.push({
        id: `case-${c.id}`,
        label: `Case study: ${c.title}`,
        group: "Projects",
        keywords: c.tags.join(" "),
        run: () => {
          navigate(`/work/${c.id}`);
        },
      }),
    );

    LIGHT_PROJECTS.forEach((p) => {
      if (p.caseStudyId || !p.githubUrl || CASE_STUDIES.some((c) => c.id === p.id)) return;
      list.push({
        id: `repo-${p.id}`,
        label: `${p.title} on GitHub`,
        group: "Projects",
        keywords: p.tags.join(" "),
        run: openUrl(p.githubUrl),
      });
    });

    if (SITE.email) {
      list.push({
        id: "email",
        label: "Send an email",
        group: "Links",
        keywords: "mail write contact",
        icon: Mail,
        run: () => {
          window.location.href = `mailto:${SITE.email}`;
        },
      });
      list.push({
        id: "copy-email",
        label: "Copy email address",
        group: "Actions",
        keywords: "clipboard",
        icon: Copy,
        run: () => {
          void navigator.clipboard.writeText(SITE.email).catch(() => {
            /* clipboard blocked */
          });
          return "Email copied";
        },
      });
    }
    if (SITE.linkedinUrl) {
      list.push({ id: "linkedin", label: "Open LinkedIn", group: "Links", run: openUrl(SITE.linkedinUrl) });
    }
    if (SITE.githubUrl) {
      list.push({ id: "github", label: "Open GitHub profile", group: "Links", run: openUrl(SITE.githubUrl) });
    }
    if (SITE.resumeUrl) {
      list.push({
        id: "resume",
        label: "Download résumé",
        group: "Actions",
        keywords: "cv pdf",
        icon: Download,
        run: () => {
          const a = document.createElement("a");
          a.href = SITE.resumeUrl;
          a.download = "";
          a.click();
          return "Résumé downloading";
        },
      });
    }
    if (SITE.calendlyUrl) {
      list.push({
        id: "call",
        label: "Book a call",
        group: "Links",
        keywords: "meeting calendar",
        icon: CalendarDays,
        run: openUrl(SITE.calendlyUrl),
      });
    }
    return list;
  }, [pathname, navigate]);

  // Matching commands, kept in group order so the list and the arrow keys agree.
  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hits = q
      ? commands.filter((c) =>
          `${c.label} ${c.group} ${c.keywords ?? ""}`.toLowerCase().includes(q),
        )
      : commands;
    const known = GROUP_ORDER.flatMap((g) => hits.filter((c) => c.group === g));
    const rest = hits.filter((c) => !GROUP_ORDER.includes(c.group));
    return [...known, ...rest];
  }, [commands, query]);

  const openPalette = useCallback(() => {
    setQuery("");
    setIndex(0);
    setOpen(true);
  }, []);

  const showToast = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const execute = useCallback(
    (cmd: Command) => {
      setOpen(false);
      // Let the palette close and scrolling resume before the action runs.
      window.setTimeout(() => {
        const message = cmd.run();
        if (message) showToast(message);
      }, 140);
    },
    [showToast],
  );

  // Ctrl/Cmd+K toggles; the nav button dispatches an event.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!ready) return;
        if (open) setOpen(false);
        else openPalette();
      }
    };
    const onOpen = () => {
      if (ready) openPalette();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(PALETTE_EVENT, onOpen);
    };
  }, [open, ready, openPalette]);

  // While open: lock page scroll, focus the input, restore focus on close.
  useEffect(() => {
    if (!open) return;
    prevFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    getLenis()?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      getLenis()?.start();
      // Give focus back, except to the nav's palette button: refocusing it after a keyboard close
      // made the browser draw a focus ring around it.
      const back = prevFocus.current;
      if (back && back.getAttribute("aria-label") !== "Open command palette") back.focus();
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const move = (delta: number) => {
    if (ordered.length === 0) return;
    const next = (index + delta + ordered.length) % ordered.length;
    setIndex(next);
    document
      .getElementById(`palette-opt-${ordered[next].id}`)
      ?.scrollIntoView({ block: "nearest" });
  };

  const onInputKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      move(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const cmd = ordered[index];
      if (cmd) execute(cmd);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      e.preventDefault();
    }
  };

  const activeId = ordered[index] ? `palette-opt-${ordered[index].id}` : undefined;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="palette"
            className="fixed inset-0 z-[400] flex items-start justify-center bg-ink/65 px-4 pt-[14svh]"
            style={{
              backgroundImage: "radial-gradient(rgba(244,241,234,0.12) 1.5px, transparent 1.5px)",
              backgroundSize: "22px 22px",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Command palette"
              className="relative w-full max-w-xl"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -28, scale: 0.95, rotate: -1.5 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.97 }}
              transition={
                reduce
                  ? { duration: 0.15 }
                  : { type: "spring", stiffness: 280, damping: 22 }
              }
            >
              {/* Stuck on the corners: a tape label and a sticker */}
              <span
                aria-hidden="true"
                className="absolute -top-3 left-6 z-10 -rotate-3 rounded-full border-2 border-ink bg-signal px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink shadow-[2px_2px_0_0_var(--color-ink)]"
              >
                Quick jump
              </span>
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 -top-6 z-10"
                initial={reduce ? { opacity: 0 } : { scale: 0, rotate: -50, opacity: 0 }}
                animate={{ scale: 1, rotate: 12, opacity: 1 }}
                transition={
                  reduce
                    ? { duration: 0.15 }
                    : { type: "spring", stiffness: 300, damping: 12, delay: 0.2 }
                }
              >
                <StarSticker size={52} />
              </motion.span>

              <div className="overflow-hidden rounded-3xl border-2 border-ink bg-paper text-ink shadow-[8px_8px_0_0_var(--color-ink)]">
                <div className="flex items-center gap-3 border-b-2 border-ink px-5">
                  <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <input
                    ref={inputRef}
                    type="text"
                    role="combobox"
                    aria-expanded="true"
                    aria-controls="palette-list"
                    aria-activedescendant={activeId}
                    aria-label="Search commands"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Type a command or search…"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setIndex(0);
                    }}
                    onKeyDown={onInputKey}
                    className="w-full bg-transparent py-4 font-display text-xl font-bold placeholder:text-ink/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className={`${keycap} shrink-0 transition-colors hover:bg-signal`}
                  >
                    esc
                  </button>
                </div>

                <ul
                  id="palette-list"
                  role="listbox"
                  aria-label="Commands"
                  data-lenis-prevent
                  className="max-h-[50svh] overflow-y-auto p-2"
                >
                  {ordered.length === 0 && (
                    <li className="flex flex-col items-center gap-2 px-3 py-8 text-center">
                      <motion.span
                        aria-hidden="true"
                        animate={reduce ? undefined : { rotate: [-6, 6, -6] }}
                        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                      >
                        <FaceSticker size={64} />
                      </motion.span>
                      <span className="font-display text-lg font-bold">Nothing matches</span>
                      <span className="font-mono text-[10px] uppercase tracking-widest opacity-60">
                        Try “work”, “resume” or “contact”
                      </span>
                    </li>
                  )}

                  {ordered.map((c, i) => {
                    const active = i === index;
                    const Icon = c.icon ?? GROUP_ICON[c.group] ?? Sparkles;
                    const firstOfGroup = i === 0 || ordered[i - 1].group !== c.group;
                    return (
                      <li key={c.id} role="presentation">
                        {firstOfGroup && (
                          <p
                            aria-hidden="true"
                            className="px-3 pb-1 pt-3 font-mono text-[10px] uppercase tracking-widest opacity-60"
                          >
                            {c.group}
                          </p>
                        )}
                        <motion.div
                          id={`palette-opt-${c.id}`}
                          role="option"
                          aria-selected={active}
                          onPointerMove={() => setIndex(i)}
                          onClick={() => execute(c)}
                          className="relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5"
                          initial={reduce ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, delay: reduce ? 0 : Math.min(i, 8) * 0.025 }}
                        >
                          {active && (
                            <motion.span
                              layoutId="palette-lens"
                              aria-hidden="true"
                              className="absolute inset-0 rounded-xl border-2 border-ink bg-signal shadow-[2px_2px_0_0_var(--color-ink)]"
                              transition={
                                reduce
                                  ? { duration: 0 }
                                  : { type: "spring", stiffness: 500, damping: 36 }
                              }
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-ink bg-paper"
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="relative flex-1 font-medium">
                            <Highlight text={c.label} query={query} />
                          </span>
                          {active && (
                            <CornerDownLeft
                              aria-hidden="true"
                              className="relative h-4 w-4 shrink-0"
                            />
                          )}
                        </motion.div>
                      </li>
                    );
                  })}
                </ul>

                <p className="flex items-center justify-between gap-3 border-t-2 border-ink px-5 py-3 font-mono text-[10px] uppercase tracking-widest">
                  <span className="flex items-center gap-2 opacity-80">
                    <kbd className={keycap}>↑↓</kbd> move
                    <kbd className={keycap}>↵</kbd> select
                    <kbd className={keycap}>esc</kbd> close
                  </span>
                  <span className="opacity-60">
                    {ordered.length} {ordered.length === 1 ? "result" : "results"}
                  </span>
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast"
            role="status"
            className="fixed bottom-6 left-1/2 z-[400] -translate-x-1/2 overflow-hidden rounded-full border-2 border-ink bg-paper px-5 py-2 shadow-[3px_3px_0_0_var(--color-ink)]"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={
              reduce ? { duration: 0.2 } : { type: "spring", stiffness: 320, damping: 20 }
            }
          >
            <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-signal">
                <Check className="h-3 w-3" aria-hidden="true" />
              </span>
              {toast}
            </span>
            {!reduce && (
              <motion.span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-signal"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: TOAST_MS / 1000, ease: "linear" }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}