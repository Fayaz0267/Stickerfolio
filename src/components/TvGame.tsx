import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useReducedMotion } from "motion/react";
import { SITE } from "../content/site";

/**
 * "Lock the Signal" — a Lights Out puzzle that fits the TV theme.
 *
 * Rules: pressing a tile flips it and its up/down/left/right neighbours.
 * Goal: get every tile lit. Each level is built by scrambling a solved board
 * with N distinct presses, so it is always solvable in at most N moves ("par").
 */

const N = 4; // 4x4 board
const CELLS = N * N;
const BEST_KEY = "sd-signal-best-level";

type Grid = boolean[];
type Puzzle = { grid: Grid; solution: Set<number>; par: number };

const pad = (n: number) => String(n).padStart(2, "0");
const allLit = (g: Grid) => g.every(Boolean);

function press(g: Grid, i: number): Grid {
  const next = g.slice();
  const r = Math.floor(i / N);
  const c = i % N;
  const flip = (rr: number, cc: number) => {
    if (rr < 0 || rr >= N || cc < 0 || cc >= N) return;
    next[rr * N + cc] = !next[rr * N + cc];
  };
  flip(r, c);
  flip(r - 1, c);
  flip(r + 1, c);
  flip(r, c - 1);
  flip(r, c + 1);
  return next;
}

function makePuzzle(level: number): Puzzle {
  const par = Math.min(2 + level, 9);
  for (;;) {
    const cells = Array.from({ length: CELLS }, (_, i) => i);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const chosen = cells.slice(0, par);
    let grid: Grid = Array(CELLS).fill(true);
    for (const c of chosen) grid = press(grid, c);
    // Some press sets cancel out; retry so the board is never already solved.
    if (!allLit(grid)) return { grid, solution: new Set(chosen), par };
  }
}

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
    /* storage blocked: progress just isn't remembered */
  }
}

export default function TvGame() {
  const reduce = !!useReducedMotion();
  const [level, setLevel] = useState(1);
  const [puzzle, setPuzzle] = useState<Puzzle>(() => makePuzzle(1));
  const [grid, setGrid] = useState<Grid>(puzzle.grid);
  const [moves, setMoves] = useState(0);
  const [hint, setHint] = useState<number | null>(null);
  const [best, setBest] = useState(readBest);
  const [announce, setAnnounce] = useState("");

  // Cells still needed to finish. Pressing a tile twice cancels out, so each
  // press just toggles that tile in or out of the remaining set.
  const remaining = useRef<Set<number>>(new Set(puzzle.solution));
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const solved = allLit(grid);

  const load = useCallback((lvl: number) => {
    const p = makePuzzle(lvl);
    remaining.current = new Set(p.solution);
    setLevel(lvl);
    setPuzzle(p);
    setGrid(p.grid);
    setMoves(0);
    setHint(null);
    setAnnounce("");
  }, []);

  const onPress = (i: number) => {
    if (solved) return;
    const next = press(grid, i);
    if (remaining.current.has(i)) remaining.current.delete(i);
    else remaining.current.add(i);
    setGrid(next);
    setMoves((m) => m + 1);
    setHint(null);

    if (allLit(next)) {
      setAnnounce(`Signal locked on level ${level}.`);
      if (level > best) {
        setBest(level);
        saveBest(level);
      }
    }
  };

  const showHint = () => {
    const first = [...remaining.current][0];
    if (first !== undefined) setHint(first);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const r = Math.floor(i / N);
    const c = i % N;
    let to = -1;
    if (e.key === "ArrowRight" && c < N - 1) to = i + 1;
    else if (e.key === "ArrowLeft" && c > 0) to = i - 1;
    else if (e.key === "ArrowDown" && r < N - 1) to = i + N;
    else if (e.key === "ArrowUp" && r > 0) to = i - N;
    if (to >= 0) {
      e.preventDefault();
      cellRefs.current[to]?.focus();
    }
  };

  // Reset hint highlight after a few seconds so it doesn't linger.
  useEffect(() => {
    if (hint === null) return;
    const id = window.setTimeout(() => setHint(null), 2500);
    return () => window.clearTimeout(id);
  }, [hint]);

  const over = moves > puzzle.par;
  const lit = grid.filter(Boolean).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center justify-between font-mono text-xs uppercase tracking-widest">
        <span>Level {pad(level)}</span>
        <span aria-live="off">
          Moves {pad(moves)} / par {pad(puzzle.par)}
        </span>
        <span>Best {pad(best)}</span>
      </div>

      <div className="relative flex min-h-[11rem] flex-1 items-center justify-center">
        <div
          role="group"
          aria-label={`Lock the Signal puzzle, level ${level}. Press a tile to flip it and its neighbours. Light every tile. ${lit} of ${CELLS} lit.`}
          className="grid aspect-square h-full max-h-full max-w-full gap-1.5"
          style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}
        >
          {grid.map((on, i) => (
            <button
              key={i}
              ref={(el) => {
                cellRefs.current[i] = el;
              }}
              type="button"
              onClick={() => onPress(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
              disabled={solved}
              aria-pressed={on}
              aria-label={`Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}, ${on ? "lit" : "dark"}`}
              data-cursor="tune"
              className={`rounded-md border-2 border-paper outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${
                reduce ? "" : "transition-[background-color,box-shadow,transform] duration-150"
              } ${
                on
                  ? "bg-signal shadow-[0_0_14px_rgba(255,90,31,0.55)]"
                  : "bg-ink hover:bg-paper/10"
              } ${hint === i ? "ring-4 ring-paper ring-offset-2 ring-offset-ink" : ""} ${
                !reduce && !solved ? "active:scale-95" : ""
              }`}
            />
          ))}
        </div>

        {solved && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/85 p-4 text-center">
            <p className="font-display text-3xl font-extrabold md:text-4xl">Signal locked</p>
            <p className="font-mono text-xs uppercase tracking-widest">
              {moves} {moves === 1 ? "move" : "moves"} · par {puzzle.par}
              {moves <= puzzle.par ? " · perfect" : ""}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button type="button" onClick={() => load(level + 1)} className="btn btn-primary btn-on-dark">
                Next signal <span aria-hidden="true">→</span>
              </button>
              {SITE.email && (
                <a href={`mailto:${SITE.email}`} className="btn btn-ghost btn-on-dark">
                  You’re sharp. Say hi
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 text-sm">
        <p className={over && !solved ? "text-signal" : "text-paper/70"}>
          {solved
            ? "All tiles lit."
            : over
              ? "Over par. Keep going, or reset."
              : "Each press flips a tile and its 4 neighbours."}
        </p>
        <span className="flex shrink-0 gap-2">
          <button type="button" onClick={showHint} disabled={solved} className="btn btn-ghost btn-on-dark">
            Hint
          </button>
          <button type="button" onClick={() => load(level)} className="btn btn-ghost btn-on-dark">
            New board
          </button>
        </span>
      </div>

      <span role="status" className="sr-only">
        {announce}
      </span>
    </div>
  );
}