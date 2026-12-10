import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useReducedMotion } from "motion/react";
import { SITE } from "../content/site";
import { createGame, H, SKILLS, W } from "./gameEngine";
import type { Game, Hud, Summary } from "./gameEngine";

/**
 * HIRE_ME.EXE — React shell around the canvas engine in gameEngine.ts.
 * Pass `onContact` to jump to the message channel; it receives a suggested message.
 */

const BEST_KEY = "sd-hireme-best";
const SOUND_KEY = "sd-hireme-sound";
const START_HUD: Hud = { weapon: 0, power: 1, bombs: 2, lives: 3 };

type Best = { score: number; stage: number };
type Phase = "idle" | "playing" | "over";
type Toast = "joke" | "offer" | null;

function readBest(): Best {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return { score: 0, stage: 0 };
    const p = JSON.parse(raw) as Partial<Best>;
    return { score: Number(p.score) || 0, stage: Number(p.stage) || 0 };
  } catch {
    return { score: 0, stage: 0 };
  }
}
function saveBest(b: Best) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(b));
  } catch {
    /* storage blocked: the score just isn't remembered */
  }
}
function readSound(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) === "1";
  } catch {
    return false;
  }
}

function ContactLink({
  label,
  message,
  onContact,
  className,
}: {
  label: string;
  message?: string;
  onContact?: (prefill?: string) => void;
  className: string;
}) {
  if (onContact) {
    return (
      <button type="button" onClick={() => onContact(message)} className={className}>
        {label}
      </button>
    );
  }
  if (!SITE.email) return null;
  const href = `mailto:${SITE.email}${message ? `?body=${encodeURIComponent(message)}` : ""}`;
  return (
    <a href={href} className={className}>
      {label}
    </a>
  );
}

type Props = {
  /** Jump to the message channel. `prefill` is a suggested message. */
  onContact?: (prefill?: string) => void;
};

export default function TvGame({ onContact }: Props) {
  const reduce = !!useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [hud, setHud] = useState<Hud>(START_HUD);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [best, setBest] = useState<Best>(readBest);
  const [isBest, setIsBest] = useState(false);
  const [sound, setSound] = useState(readSound);
  const reduceRef = useRef(reduce);
  const soundRef = useRef(sound);
  const bestRef = useRef(best);
  const [toast, setToast] = useState<Toast>(null);
  const [announce, setAnnounce] = useState("");

  const finish = useCallback((s: Summary) => {
    const better = s.score > bestRef.current.score;
    if (better) {
      const b = { score: s.score, stage: s.stage };
      bestRef.current = b;
      saveBest(b);
      setBest(b);
    }
    setIsBest(better);
    setSummary(s);
    setToast(null);
    setPhase("over");
    setAnnounce(`Game over. ${s.rank}. Score ${s.score}, stage ${s.stage}.`);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = createGame(
      canvas,
      {
        onHud: setHud,
        onJoke: () => setToast((t) => (t === "offer" ? t : "joke")),
        onOffer: () => setToast("offer"),
        onOver: finish,
        onStage: setAnnounce,
      },
      { reduce: reduceRef.current, sound: soundRef.current },
    );
    gameRef.current = g;
    return () => {
      g.destroy();
      gameRef.current = null;
    };
  }, [finish]);

  useEffect(() => {
    reduceRef.current = reduce;
    gameRef.current?.setReduce(reduce);
  }, [reduce]);

  useEffect(() => {
    soundRef.current = sound;
    gameRef.current?.setSound(sound);
    try {
      window.localStorage.setItem(SOUND_KEY, sound ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [sound]);

  // Toasts hide themselves so they never cover the playfield for long.
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), toast === "offer" ? 14000 : 6000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const start = () => {
    setSummary(null);
    setToast(null);
    setHud(START_HUD);
    setIsBest(false);
    setPhase("playing");
    gameRef.current?.start();
    wrapRef.current?.focus();
  };

  const toWorld = (cx: number, cy: number) => {
    const c = canvasRef.current;
    if (!c) return { x: W / 2, y: H / 2 };
    const r = c.getBoundingClientRect();
    const s = Math.min(r.width / W, r.height / H);
    const left = r.left + (r.width - W * s) / 2;
    const top = r.top + (r.height - H * s) / 2;
    return { x: (cx - left) / s, y: (cy - top) / s };
  };

  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (phase !== "playing") return;
    const p = toWorld(e.clientX, e.clientY);
    gameRef.current?.pointer(p.x, p.y, e.pointerType === "touch");
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>, down: boolean) => {
    if (phase !== "playing") return;
    const onControl = (e.target as HTMLElement).closest("button,a");
    if (onControl && (e.key === " " || e.key === "Enter")) return; // let buttons behave normally
    if (gameRef.current?.key(e.key, down)) e.preventDefault();
  };

  const releaseKeys = () => {
    for (const k of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) gameRef.current?.key(k, false);
  };

  const equipped = SKILLS[hud.weapon];
  const overMessage = summary
    ? `Hi! I just played HIRE_ME.EXE and reached stage ${summary.stage} (${summary.rank}) with ${summary.score} points${
        summary.offer ? ", and got the offer letter" : ""
      }. Let's talk.`
    : undefined;

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-2"
      onKeyDown={(e) => onKey(e, true)}
      onKeyUp={(e) => onKey(e, false)}
    >
      <div
        ref={wrapRef}
        role="group"
        aria-label="HIRE_ME.EXE shooter. Move with the mouse, a finger drag, or arrow keys. Your plane fires automatically. Space or the Rollback button clears bullets."
        data-cursor="hide"
        tabIndex={0}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onBlur={releaseKeys}
        className="relative min-h-[12rem] flex-1 overflow-hidden rounded-lg border-2 border-paper/40 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
        style={{ touchAction: phase === "playing" ? "none" : "pan-y" }}
      >
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          aria-hidden="true"
          className="h-full w-full object-contain"
          style={{ imageRendering: "pixelated" }}
        />

        {/* CRT: scanlines + vignette. Purely decorative and static. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0, rgba(0,0,0,0) 2px, rgba(0,0,0,0.28) 3px)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)",
          }}
        />

        {toast && phase === "playing" && (
          <div
            role="status"
            className="absolute inset-x-2 bottom-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-paper bg-ink/95 p-2 text-left text-xs"
          >
            {toast === "offer" ? (
              <>
                <p className="min-w-0 flex-1">
                  <strong className="font-display">Offer letter unlocked.</strong> You beat the whole hiring
                  funnel. Claim it.
                </p>
                <ContactLink
                  label="Claim it → message me"
                  onContact={onContact}
                  message="Hi! I beat the hiring funnel in HIRE_ME.EXE and got the offer letter. Let's talk about an internship."
                  className="btn btn-primary btn-on-dark"
                />
              </>
            ) : (
              <>
                <p className="min-w-0 flex-1">
                  <strong className="font-display">Impossible boss level!</strong> Skip straight to the
                  message channel and hire a motivated student.
                </p>
                <ContactLink
                  label="Skip to message"
                  onContact={onContact}
                  message="Hi! I beat the 5-years-experience boss. Let's talk about an internship."
                  className="btn btn-primary btn-on-dark"
                />
              </>
            )}
          </div>
        )}

        {phase === "idle" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-ink/70 p-4 text-center">
            <p className="font-display text-3xl font-extrabold leading-none md:text-5xl">HIRE_ME.EXE</p>
            <p className="max-w-sm text-sm">
              You’re a paper-plane résumé. Fly it through the hiring funnel, collect skills as weapons, beat
              four bosses and get the offer. Then it loops, harder, until you lose.
            </p>
            <button type="button" onClick={start} className="btn btn-primary btn-on-dark">
              Start <span aria-hidden="true">→</span>
            </button>
            <p className="font-mono text-[10px] uppercase tracking-widest text-paper/70">
              Mouse / drag / arrows move · auto-fire · space = rollback
              {best.score > 0 ? ` · best ${best.score}` : ""}
            </p>
          </div>
        )}

        {phase === "over" && summary && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-y-auto bg-ink/85 p-4 text-center">
            <p className="font-display text-3xl font-extrabold leading-none md:text-4xl">
              {summary.offer ? "Offer secured" : "Rejection email"}
            </p>
            <p className="font-mono text-xs uppercase tracking-widest">
              {summary.rank} · stage {summary.stage} · {summary.score} pts
              {isBest ? " · new best" : ` · best ${best.score}`}
            </p>
            <p className="max-w-xs text-xs text-paper/80">
              {summary.offer
                ? "You beat the funnel. The offer is real, the message form is one click away."
                : "We regret to inform you your plane was shot down. Many strong applicants were."}
            </p>
            <ul className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Skills collected">
              {SKILLS.map((s, i) => (
                <li
                  key={s.name}
                  className="flex items-center gap-1 rounded border border-paper/40 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest"
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.short} ×{summary.skills[i]}
                </li>
              ))}
            </ul>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
              <button type="button" onClick={start} className="btn btn-primary btn-on-dark">
                Run it back <span aria-hidden="true">→</span>
              </button>
              <ContactLink
                label="Send me your score"
                message={overMessage}
                onContact={onContact}
                className="btn btn-ghost btn-on-dark"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={`Equipped skill: ${equipped.name}, power ${hud.power} of 3`}
          className="flex flex-wrap items-center gap-1.5"
        >
          {SKILLS.map((s, i) => {
            const active = i === hud.weapon;
            return (
              <span
                key={s.name}
                className={`flex items-center gap-1.5 rounded-md border-2 px-2 py-1 font-mono text-[11px] uppercase tracking-widest ${
                  active ? "border-paper bg-paper text-ink" : "border-paper/30 text-paper/60"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full border border-ink"
                  style={{ background: s.color }}
                />
                {s.short}
                {active && (
                  <span aria-hidden="true" className="flex gap-0.5">
                    {[1, 2, 3].map((n) => (
                      <span
                        key={n}
                        className={`h-2 w-1 rounded-sm ${n <= hud.power ? "bg-signal" : "bg-ink/25"}`}
                      />
                    ))}
                  </span>
                )}
              </span>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => gameRef.current?.bomb()}
            disabled={phase !== "playing" || hud.bombs <= 0}
            className="btn btn-ghost btn-on-dark"
          >
            Rollback ×{hud.bombs}
          </button>
          <button
            type="button"
            aria-pressed={sound}
            onClick={() => setSound((v) => !v)}
            className="font-mono text-[11px] uppercase tracking-widest underline underline-offset-4"
          >
            Sound {sound ? "on" : "off"}
          </button>
          <ContactLink
            label="Skip game, contact me"
            onContact={onContact}
            className="font-mono text-[11px] uppercase tracking-widest underline underline-offset-4"
          />
        </div>
      </div>

      <span role="status" className="sr-only">
        {announce}
      </span>
    </div>
  );
}