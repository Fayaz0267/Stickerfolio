import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useReducedMotion } from "motion/react";

// Logical world size. The canvas is scaled to fit the TV screen.
const W = 360;
const H = 270;
const PADDLE_W = 62;
const PADDLE_H = 12;
const PADDLE_Y = H - 26;
const START_LIVES = 3;
const BEST_KEY = "sd-game-best";

const INK = "#14110f";
const PAPER = "#f4efe6";
const SIGNAL = "#ff5a1f";

type Kind = "star" | "bug";
type Item = { x: number; y: number; vy: number; r: number; rot: number; vr: number; kind: Kind };
type Phase = "idle" | "playing" | "over";
type World = {
  items: Item[];
  paddleX: number;
  targetX: number;
  spawn: number;
  elapsed: number;
  flash: number;
  score: number;
  lives: number;
  left: boolean;
  right: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");
const clampX = (x: number) => Math.min(W - PADDLE_W / 2, Math.max(PADDLE_W / 2, x));

function readBest(): number {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(n: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(n));
  } catch {
    /* storage blocked: the score just isn't remembered */
  }
}

function burst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points: number,
  rot: number,
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (Math.PI * i) / points - Math.PI / 2;
    const px = cx + r * Math.cos(a);
    const py = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawScene(ctx: CanvasRenderingContext2D, items: Item[], paddleX: number, flash: number) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);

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

  for (const it of items) {
    if (it.kind === "star") {
      burst(ctx, it.x, it.y, it.r, it.r * 0.62, 8, it.rot);
      ctx.fillStyle = SIGNAL;
      ctx.fill();
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        for (const dy of [-5, 0, 5]) {
          ctx.beginPath();
          ctx.moveTo(it.x + side * it.r * 0.6, it.y + dy);
          ctx.lineTo(it.x + side * it.r * 1.15, it.y + dy * 1.6);
          ctx.stroke();
        }
      }
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.arc(it.x, it.y, it.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(it.x - 3.2, it.y - 2, 1.9, 0, Math.PI * 2);
      ctx.arc(it.x + 3.2, it.y - 2, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Paddle
  ctx.fillStyle = PAPER;
  ctx.beginPath();
   if (typeof ctx.roundRect === "function") {
    ctx.roundRect(paddleX - PADDLE_W / 2, PADDLE_Y, PADDLE_W, PADDLE_H, 5);
  } else {
    ctx.rect(paddleX - PADDLE_W / 2, PADDLE_Y, PADDLE_W, PADDLE_H);
  }
  ctx.fill();
  ctx.fillStyle = SIGNAL;
  ctx.fillRect(paddleX - PADDLE_W / 2 + 5, PADDLE_Y, PADDLE_W - 10, 3);

  if (flash > 0) {
    ctx.fillStyle = `rgba(255,90,31,${(flash * 0.35).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

export default function TvGame() {
  const reduce = !!useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(START_LIVES);
  const [best, setBest] = useState(readBest);
  const bestRef = useRef(best);

  const world = useRef<World>({
    items: [],
    paddleX: W / 2,
    targetX: W / 2,
    spawn: 0.6,
    elapsed: 0,
    flash: 0,
    score: 0,
    lives: START_LIVES,
    left: false,
    right: false,
  });

  const finish = useCallback((final: number) => {
    if (final > bestRef.current) {
      bestRef.current = final;
      saveBest(final);
      setBest(final);
    }
    setPhase("over");
  }, []);

  const start = () => {
    const w = world.current;
    w.items = [];
    w.paddleX = W / 2;
    w.targetX = W / 2;
    w.spawn = 0.6;
    w.elapsed = 0;
    w.flash = 0;
    w.score = 0;
    w.lives = START_LIVES;
    w.left = false;
    w.right = false;
    setScore(0);
    setLives(START_LIVES);
    setPhase("playing");
    wrapRef.current?.focus();
  };

  // Game loop. Runs only while playing; otherwise draws one still frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const w = world.current;

    if (phase !== "playing") {
      drawScene(ctx, w.items, w.paddleX, 0);
      return;
    }

    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      w.elapsed += dt;
      const d = Math.min(w.elapsed / 60, 1); // difficulty ramps over a minute

      const dir = (w.right ? 1 : 0) - (w.left ? 1 : 0);
      if (dir !== 0) w.targetX = clampX(w.targetX + dir * 300 * dt);
      w.paddleX += (w.targetX - w.paddleX) * Math.min(1, dt * 20);

      w.spawn -= dt;
      if (w.spawn <= 0) {
        const bug = Math.random() < 0.28 + 0.2 * d;
        w.items.push({
          x: 18 + Math.random() * (W - 36),
          y: -16,
          vy: 80 + 100 * d + Math.random() * 30,
          r: bug ? 11 : 10,
          rot: 0,
          vr: (Math.random() - 0.5) * 4,
          kind: bug ? "bug" : "star",
        });
        w.spawn = 0.85 - 0.45 * d + Math.random() * 0.25;
      }

      let over = false;
      const next: Item[] = [];
      for (const it of w.items) {
        it.y += it.vy * dt;
        it.rot += it.vr * dt;

        const hit =
          it.y + it.r >= PADDLE_Y &&
          it.y - it.r <= PADDLE_Y + PADDLE_H &&
          Math.abs(it.x - w.paddleX) <= PADDLE_W / 2 + it.r * 0.5;

        if (hit) {
          if (it.kind === "star") {
            w.score += 1;
            setScore(w.score);
          } else {
            w.lives -= 1;
            setLives(w.lives);
            if (!reduce) w.flash = 1;
            if (w.lives <= 0) over = true;
          }
          continue;
        }
        if (it.y - it.r > H) continue;
        next.push(it);
      }
      w.items = next;
      w.flash = Math.max(0, w.flash - dt * 4);

      drawScene(ctx, w.items, w.paddleX, w.flash);

      if (over) {
        finish(w.score);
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
    }
    if (handled && phase === "playing") e.preventDefault();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div
        aria-hidden="true"
        className="flex items-center justify-between font-mono text-xs uppercase tracking-widest"
      >
        <span>Score {pad(score)}</span>
        <span className="flex gap-1.5">
          {Array.from({ length: START_LIVES }, (_, i) => (
            <span
              key={i}
              className={`h-3 w-3 rounded-full border-2 border-paper ${
                i < lives ? "bg-signal" : ""
              }`}
            />
          ))}
        </span>
        <span>Best {pad(best)}</span>
      </div>

      <div
        ref={wrapRef}
        role="group"
            aria-label="Star Catcher game. Move the mouse, drag, or use the arrow keys."
        data-cursor="hide"
        tabIndex={0}
        onKeyDown={(e) => setKey(e, true)}
        onKeyUp={(e) => setKey(e, false)}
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

        {phase !== "playing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/85 p-4 text-center">
            {phase === "over" ? (
              <>
                <p className="font-display text-3xl font-extrabold md:text-4xl">Game over</p>
                <p className="font-mono text-xs uppercase tracking-widest">
                  You caught {score} · best {best}
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-2xl font-extrabold leading-tight md:text-3xl">
                  Catch the stars. Dodge the bugs.
                </p>
                <p className="max-w-xs text-sm">Move the mouse, drag, or use the ← → keys.</p>
              </>
            )}
            <button
              type="button"
              onClick={start}
              className="btn btn-primary btn-on-dark"
            >
              {phase === "over" ? "Play again" : "Start"} <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </div>

      <span role="status" className="sr-only">
        {phase === "over" ? `Game over. You caught ${score} stars.` : ""}
      </span>
    </div>
  );
}