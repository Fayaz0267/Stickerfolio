import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useReducedMotion } from "motion/react";
import { SITE } from "../content/site";

/**
 * "Catch the Internship" — an endless shooter. It runs until the player runs out of lives.
 *
 * - Your plane auto-fires. Pick which SKILL it fires (1-4, Q/E, or the buttons).
 * - Requirement blocks (PYTHON, REACT...) only break when hit by the matching skill.
 * - INTERNSHIP / STIPEND / FREE PIZZA are good. UNPAID WORK costs a life if you shoot it.
 * - "N YRS EXP" is the joke boss: it takes 3 hits, shakes the screen and shows the CTA.
 * - Every few clears the level goes up: faster blocks, quicker spawns, sideways drift,
 *   more UNPAID WORK, and new skills (AWS at level 3, Flutter at level 5).
 */

// Logical world size. The canvas is scaled to fit the TV screen.
const W = 360;
const H = 270;
const SHIP_Y = H - 22;
const START_LIVES = 3;
const BEST_KEY = "sd-internship-best";
const FONT = "bold 9px ui-monospace, Menlo, Consolas, monospace";

const INK = "#14110f";
const PAPER = "#f4efe6";
const SIGNAL = "#ff5a1f";

// Swap these for any skills you want visitors to remember.
const SKILLS = [
  { name: "PYTHON", short: "PY", color: "#ffd23f" },
  { name: "REACT", short: "RE", color: "#5ad1ff" },
  { name: "AWS", short: "AWS", color: "#c58bff" },
  { name: "FLUTTER", short: "FL", color: "#7ee081" },
] as const;
const UNLOCK_AT = [1, 1, 3, 5];

type Kind = "req" | "intern" | "stipend" | "pizza" | "unpaid" | "boss";
type Item = {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  label: string;
  skill: number;
  hits: number;
  years: number;
  flash: number;
  dead: boolean;
};
type Bolt = { x: number; y: number; skill: number };
type Phase = "idle" | "playing" | "over";
type World = {
  items: Item[];
  bolts: Bolt[];
  shipX: number;
  targetX: number;
  spawn: number;
  cool: number;
  pizza: number;
  invuln: number;
  flash: number;
  shake: number;
  score: number;
  lives: number;
  level: number;
  clears: number;
  unlocked: number;
  skill: number;
  bossIn: number;
  jokeShown: boolean;
  banner: { text: string; t: number } | null;
  nextId: number;
  left: boolean;
  right: boolean;
  over: boolean;
};
type Best = { score: number; level: number };
type Result = { score: number; level: number; isBest: boolean };

const pad = (n: number) => String(n).padStart(2, "0");
const clampX = (x: number) => Math.min(W - 16, Math.max(16, x));
const unlockedFor = (level: number) => (level >= 5 ? 4 : level >= 3 ? 3 : 2);
const clearsNeeded = (level: number) => 7 + level;

function newWorld(): World {
  return {
    items: [],
    bolts: [],
    shipX: W / 2,
    targetX: W / 2,
    spawn: 0.8,
    cool: 0,
    pizza: 0,
    invuln: 0,
    flash: 0,
    shake: 0,
    score: 0,
    lives: START_LIVES,
    level: 1,
    clears: 0,
    unlocked: 2,
    skill: 0,
    bossIn: 4,
    jokeShown: false,
    banner: null,
    nextId: 1,
    left: false,
    right: false,
    over: false,
  };
}

function readBest(): Best {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return { score: 0, level: 0 };
    const p = JSON.parse(raw) as Partial<Best>;
    return { score: Number(p.score) || 0, level: Number(p.level) || 0 };
  } catch {
    return { score: 0, level: 0 };
  }
}

function saveBest(b: Best) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(b));
  } catch {
    /* storage blocked: the score just isn't remembered */
  }
}

function makeItem(id: number, kind: Kind, level: number, unlocked: number): Item {
  const speed = Math.min(150, 36 + 9 * level) * (0.85 + Math.random() * 0.3);
  const skill = kind === "req" ? Math.floor(Math.random() * unlocked) : 0;
  const label =
    kind === "req"
      ? SKILLS[skill].name
      : kind === "intern"
        ? "INTERNSHIP"
        : kind === "stipend"
          ? "STIPEND"
          : kind === "pizza"
            ? "FREE PIZZA"
            : kind === "unpaid"
              ? "UNPAID WORK"
              : "5 YRS EXP";
  const w = kind === "boss" ? 78 : Math.ceil(label.length * 5.7) + 12;
  const h = kind === "boss" ? 22 : 16;
  const drifts =
    (kind === "req" || kind === "unpaid") && level >= 3 && Math.random() < Math.min(0.6, 0.15 + 0.05 * level);
  const vx = drifts ? (Math.random() < 0.5 ? -1 : 1) * Math.min(60, 12 + 3 * level) : 0;
  return {
    id,
    kind,
    x: w / 2 + 4 + Math.random() * (W - w - 8),
    y: -h,
    w,
    h,
    vx,
    vy: kind === "boss" ? speed * 0.55 : kind === "req" || kind === "unpaid" ? speed : speed * 0.9,
    label,
    skill,
    hits: 0,
    years: 5,
    flash: 0,
    dead: false,
  };
}

function drawScene(ctx: CanvasRenderingContext2D, w: World) {
  ctx.save();
  if (w.shake > 0) {
    ctx.translate((Math.random() - 0.5) * w.shake * 8, (Math.random() - 0.5) * w.shake * 8);
  }
  ctx.fillStyle = INK;
  ctx.fillRect(-12, -12, W + 24, H + 24);

  // Faint grid
  ctx.strokeStyle = "rgba(244,239,230,0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }

  ctx.font = FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const it of w.items) {
    const x0 = Math.round(it.x - it.w / 2);
    const y0 = Math.round(it.y - it.h / 2);
    let fill = INK;
    let stroke = PAPER;
    let text = PAPER;
    if (it.kind === "req") stroke = SKILLS[it.skill].color;
    else if (it.kind === "intern") {
      fill = SIGNAL;
      text = INK;
    } else if (it.kind === "stipend") {
      fill = PAPER;
      stroke = SIGNAL;
      text = INK;
    } else if (it.kind === "pizza") {
      fill = "#ffd23f";
      text = INK;
    } else if (it.kind === "unpaid") {
      stroke = SIGNAL;
      text = SIGNAL;
    } else {
      fill = "#b3270a";
    }

    ctx.fillStyle = fill;
    ctx.fillRect(x0, y0, it.w, it.h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = it.kind === "boss" ? 3 : 2;
    if (it.kind === "unpaid") ctx.setLineDash([3, 2]);
    ctx.strokeRect(x0 + 1, y0 + 1, it.w - 2, it.h - 2);
    ctx.setLineDash([]);

    if (it.flash > 0) {
      ctx.fillStyle = `rgba(244,239,230,${Math.min(0.6, it.flash * 3).toFixed(2)})`;
      ctx.fillRect(x0, y0, it.w, it.h);
    }

    ctx.fillStyle = text;
    ctx.fillText(it.kind === "boss" ? `${it.years} YRS EXP` : it.label, it.x, it.y + (it.kind === "boss" ? -3 : 1));
    if (it.kind === "boss") {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < it.hits ? SIGNAL : "rgba(244,239,230,0.35)";
        ctx.fillRect(it.x - 11 + i * 8, it.y + 5, 6, 3);
      }
    }
  }

  // Bolts
  for (const b of w.bolts) {
    ctx.fillStyle = SKILLS[b.skill].color;
    ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 5, 3, 10);
  }

  // Ship (paper plane), blinking while invulnerable
  if (!(w.invuln > 0 && Math.floor(w.invuln * 10) % 2 === 0)) {
    const x = w.shipX;
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(x, SHIP_Y - 10);
    ctx.lineTo(x + 14, SHIP_Y + 8);
    ctx.lineTo(x, SHIP_Y + 3);
    ctx.lineTo(x - 14, SHIP_Y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = SKILLS[w.skill].color;
    ctx.fillRect(x - 2, SHIP_Y - 4, 4, 5);
  }
  ctx.restore();

  if (w.flash > 0) {
    ctx.fillStyle = `rgba(255,90,31,${(w.flash * 0.35).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (w.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, w.banner.t * 1.5);
    ctx.font = "bold 18px ui-monospace, Menlo, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText(w.banner.text, W / 2, H * 0.4);
    ctx.fillStyle = SIGNAL;
    ctx.fillText(w.banner.text, W / 2, H * 0.4);
    ctx.restore();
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
  /** Jump to the message channel. `prefill` is a suggested message (e.g. the score). */
  onContact?: (prefill?: string) => void;
};

export default function TvGame({ onContact }: Props) {
  const reduce = !!useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(START_LIVES);
  const [level, setLevel] = useState(1);
  const [unlocked, setUnlocked] = useState(2);
  const [skill, setSkill] = useState(0);
  const [toast, setToast] = useState(false);
  const [best, setBest] = useState<Best>(readBest);
  const [result, setResult] = useState<Result | null>(null);
  const bestRef = useRef(best);

  const world = useRef<World>(newWorld());

  const finish = useCallback((finalScore: number, finalLevel: number) => {
    const isBest = finalScore > bestRef.current.score;
    if (isBest) {
      const b = { score: finalScore, level: finalLevel };
      bestRef.current = b;
      saveBest(b);
      setBest(b);
    }
    setResult({ score: finalScore, level: finalLevel, isBest });
    setPhase("over");
  }, []);

  const start = () => {
    world.current = newWorld();
    setScore(0);
    setLives(START_LIVES);
    setLevel(1);
    setUnlocked(2);
    setSkill(0);
    setToast(false);
    setResult(null);
    setPhase("playing");
    wrapRef.current?.focus();
  };

  const selectSkill = (i: number) => {
    if (i < 0 || i >= world.current.unlocked) return;
    world.current.skill = i;
    setSkill(i);
  };

  // The joke toast hides itself so it never blocks the playfield for long.
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(false), 7000);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Game loop. Runs only while playing; otherwise draws one still frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const w = world.current;

    if (phase !== "playing") {
      drawScene(ctx, w);
      return;
    }

    const gain = (n: number) => {
      w.score += n;
      setScore(w.score);
    };

    const loseLife = () => {
      if (w.invuln > 0 || w.over) return;
      w.lives -= 1;
      setLives(w.lives);
      w.invuln = 1.2;
      if (!reduce) {
        w.flash = 1;
        w.shake = Math.max(w.shake, 0.6);
      }
      if (w.lives <= 0) w.over = true;
    };

    const cleared = () => {
      w.clears += 1;
      if (w.clears < clearsNeeded(w.level)) return;
      w.clears = 0;
      w.level += 1;
      setLevel(w.level);
      const u = unlockedFor(w.level);
      let text = `LEVEL ${w.level}`;
      if (u > w.unlocked) {
        w.unlocked = u;
        setUnlocked(u);
        text = `LEVEL ${w.level} · ${SKILLS[u - 1].name} UNLOCKED`;
      }
      w.banner = { text, t: 1.8 };
    };

    const hit = (it: Item, b: Bolt) => {
      switch (it.kind) {
        case "req":
          if (it.skill === b.skill) {
            it.dead = true;
            gain(10);
            cleared();
          } else {
            it.flash = 0.2; // wrong skill: bolt is wasted, no penalty
          }
          break;
        case "intern":
          it.dead = true;
          gain(25);
          cleared();
          break;
        case "stipend":
          it.dead = true;
          gain(15);
          if (w.lives < START_LIVES) {
            w.lives += 1;
            setLives(w.lives);
          }
          cleared();
          break;
        case "pizza":
          it.dead = true;
          w.pizza = 6;
          gain(5);
          cleared();
          break;
        case "unpaid":
          it.dead = true;
          loseLife();
          break;
        case "boss":
          it.hits += 1;
          it.years += 1;
          it.flash = 0.15;
          if (!reduce) w.shake = Math.max(w.shake, it.hits >= 3 ? 1 : 0.5);
          if (!w.jokeShown) {
            w.jokeShown = true;
            setToast(true);
          }
          if (it.hits >= 3) {
            it.dead = true;
            gain(50);
            cleared();
          }
          break;
      }
    };

    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      // Ship
      const dir = (w.right ? 1 : 0) - (w.left ? 1 : 0);
      if (dir !== 0) w.targetX = clampX(w.targetX + dir * 300 * dt);
      w.shipX += (w.targetX - w.shipX) * Math.min(1, dt * 20);
      w.invuln = Math.max(0, w.invuln - dt);
      w.pizza = Math.max(0, w.pizza - dt);

      // Auto-fire
      w.cool -= dt;
      if (w.cool <= 0) {
        w.bolts.push({ x: w.shipX, y: SHIP_Y - 10, skill: w.skill });
        w.cool = w.pizza > 0 ? 0.11 : 0.3;
      }

      // Spawning: faster and meaner every level.
      w.spawn -= dt;
      if (w.spawn <= 0) {
        const unpaidP = Math.min(0.3, 0.1 + 0.015 * w.level);
        const r = Math.random();
        const kind: Kind =
          r < unpaidP
            ? "unpaid"
            : r < unpaidP + 0.12
              ? "intern"
              : r < unpaidP + 0.16
                ? "stipend"
                : r < unpaidP + 0.2
                  ? "pizza"
                  : "req";
        w.items.push(makeItem(w.nextId++, kind, w.level, w.unlocked));
        w.spawn = Math.max(0.38, 1.25 - 0.08 * w.level) + Math.random() * 0.3;
      }
      if (w.level >= 2 && !w.items.some((i) => i.kind === "boss" && !i.dead)) {
        w.bossIn -= dt;
        if (w.bossIn <= 0) {
          w.items.push(makeItem(w.nextId++, "boss", w.level, w.unlocked));
          w.bossIn = Math.max(8, 18 - w.level);
        }
      }

      // Bolts vs items
      const liveBolts: Bolt[] = [];
      for (const b of w.bolts) {
        b.y -= 340 * dt;
        if (b.y < -10) continue;
        let used = false;
        for (const it of w.items) {
          if (it.dead) continue;
          if (Math.abs(b.x - it.x) <= it.w / 2 && Math.abs(b.y - it.y) <= it.h / 2) {
            used = true;
            hit(it, b);
            break;
          }
        }
        if (!used) liveBolts.push(b);
      }
      w.bolts = liveBolts;

      // Items vs ship and floor
      for (const it of w.items) {
        if (it.dead) continue;
        it.y += it.vy * dt;
        it.x += it.vx * dt;
        if (it.x < it.w / 2 + 2 || it.x > W - it.w / 2 - 2) it.vx = -it.vx;
        it.flash = Math.max(0, it.flash - dt);

        const touching =
          Math.abs(it.x - w.shipX) <= it.w / 2 + 11 &&
          it.y + it.h / 2 >= SHIP_Y - 9 &&
          it.y - it.h / 2 <= SHIP_Y + 8;
        if (touching) {
          if (it.kind === "intern" || it.kind === "stipend" || it.kind === "pizza") {
            hit(it, { x: it.x, y: it.y, skill: -1 }); // collecting by touch
          } else {
            it.dead = true;
            loseLife();
          }
        } else if (it.y - it.h / 2 > H) {
          it.dead = true;
          if (it.kind === "req" || it.kind === "boss") loseLife();
        }
      }
      w.items = w.items.filter((i) => !i.dead);

      w.flash = Math.max(0, w.flash - dt * 4);
      w.shake = Math.max(0, w.shake - dt * 3);
      if (w.banner) {
        w.banner.t -= dt;
        if (w.banner.t <= 0) w.banner = null;
      }

      drawScene(ctx, w);

      if (w.over) {
        finish(w.score, w.level);
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, reduce, finish]);

  const toWorldX = (clientX: number) => {
    const c = canvasRef.current;
    if (!c) return W / 2;
    const r = c.getBoundingClientRect();
    const scale = Math.min(r.width / W, r.height / H);
    const left = r.left + (r.width - W * scale) / 2;
    return (clientX - left) / scale;
  };

  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (phase !== "playing") return;
    world.current.targetX = clampX(toWorldX(e.clientX));
  };

  const setKey = (e: KeyboardEvent<HTMLDivElement>, down: boolean) => {
    const k = e.key;
    const w = world.current;
    let handled = false;
    if (k === "ArrowLeft" || k === "a" || k === "A") {
      w.left = down;
      handled = true;
    } else if (k === "ArrowRight" || k === "d" || k === "D") {
      w.right = down;
      handled = true;
    } else if (down && phase === "playing") {
      if (k >= "1" && k <= "4") {
        selectSkill(Number(k) - 1);
        handled = true;
      } else if (k === "q" || k === "Q") {
        selectSkill((w.skill + w.unlocked - 1) % w.unlocked);
        handled = true;
      } else if (k === "e" || k === "E") {
        selectSkill((w.skill + 1) % w.unlocked);
        handled = true;
      }
    }
    if (handled && phase === "playing") e.preventDefault();
  };

  const shareText = result
    ? `Hi! I just reached level ${result.level} (score ${result.score}) in Catch the Internship. Let's talk.`
    : undefined;

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3"
      onKeyDown={(e) => setKey(e, true)}
      onKeyUp={(e) => setKey(e, false)}
    >
      <div
        aria-hidden="true"
        className="flex items-center justify-between font-mono text-xs uppercase tracking-widest"
      >
        <span>Score {pad(score)}</span>
        <span className="flex gap-1.5">
          {Array.from({ length: START_LIVES }, (_, i) => (
            <span
              key={i}
              className={`h-3 w-3 rounded-full border-2 border-paper ${i < lives ? "bg-signal" : ""}`}
            />
          ))}
        </span>
        <span>
          Lv {pad(level)} · Best {pad(best.score)}
        </span>
      </div>

      <div
        ref={wrapRef}
        role="group"
        aria-label="Catch the Internship game. Move the mouse, drag, or use the arrow keys. Press 1 to 4 to switch skill."
        data-cursor="hide"
        tabIndex={0}
        onBlur={() => {
          world.current.left = false;
          world.current.right = false;
        }}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        className="relative min-h-[11rem] flex-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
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

        {toast && phase === "playing" && (
          <div
            role="status"
            className="absolute inset-x-2 top-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-paper bg-ink/95 p-2 text-left text-xs"
          >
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
          </div>
        )}

        {phase !== "playing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/85 p-4 text-center">
            {phase === "over" && result ? (
              <>
                <p className="font-display text-3xl font-extrabold md:text-4xl">Game over</p>
                <p className="font-mono text-xs uppercase tracking-widest">
                  Level {result.level} · score {result.score}
                  {result.isBest ? " · new best" : ` · best ${best.score}`}
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-2xl font-extrabold leading-tight md:text-3xl">
                  Catch the internship.
                </p>
                <p className="max-w-xs text-sm">
                  Match your skill to each requirement. Skip UNPAID WORK. It gets harder every level.
                </p>
              </>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button type="button" onClick={start} className="btn btn-primary btn-on-dark">
                {phase === "over" ? "Play again" : "Start"} <span aria-hidden="true">→</span>
              </button>
              {phase === "over" && (
                <ContactLink
                  label="Send me your score"
                  message={shareText}
                  onContact={onContact}
                  className="btn btn-ghost btn-on-dark"
                />
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Choose the skill your plane fires" className="flex flex-wrap gap-2">
          {SKILLS.map((s, i) => {
            const locked = i >= unlocked;
            const active = i === skill && !locked;
            return (
              <button
                key={s.name}
                type="button"
                disabled={locked || phase !== "playing"}
                aria-pressed={active}
                onClick={() => selectSkill(i)}
                className={`flex items-center gap-1.5 rounded-md border-2 px-2 py-1 font-mono text-[11px] uppercase tracking-widest outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${
                  active ? "border-paper bg-paper text-ink" : "border-paper/40"
                } ${locked ? "opacity-40" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full border border-ink"
                  style={{ background: locked ? "transparent" : s.color }}
                />
                {i + 1} {s.short}
                {locked && <span className="sr-only"> (unlocks at level {UNLOCK_AT[i]})</span>}
                {locked && <span aria-hidden="true"> L{UNLOCK_AT[i]}</span>}
              </button>
            );
          })}
        </div>
        <ContactLink
          label="Skip game, contact me"
          onContact={onContact}
          className="font-mono text-[11px] uppercase tracking-widest underline underline-offset-4"
        />
      </div>

      <span role="status" className="sr-only">
        {phase === "over" && result ? `Game over. You reached level ${result.level} with ${result.score} points.` : ""}
      </span>
    </div>
  );
}