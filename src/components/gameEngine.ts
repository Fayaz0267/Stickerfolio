/**
 * HIRE_ME.EXE — engine.
 *
 * You are a paper-plane résumé flying through the hiring funnel.
 * Four stages, each ending in a boss: ATS Filter, The Timer, Whiteboard, Culture Fit.
 * Beat all four and you get the offer. Then the funnel loops, harder, until you lose.
 *
 * Skills are weapons: PYTHON spread, REACT homing, AWS piercing beam, FLUTTER rapid twin-stream.
 * Pure canvas, no dependencies. React only wraps it (see TvGame.tsx).
 */

export const W = 384;
export const H = 288;

const INK = "#14110f";
const PAPER = "#f4efe6";
const SIGNAL = "#ff5a1f";
const HOT = "#ff9a5c";
const ACCENT = ["#ff5a1f", "#4de2ff", "#7dff8a", "#ff6bd6"];
const TAU = Math.PI * 2;
const STAGE_LEN = 24; // seconds of waves before the boss warning
const PR = 3.5; // player hitbox radius (small, shmup style; shown as the orange dot)

// Swap these for any skills you want visitors to remember.
export const SKILLS = [
  { name: "PYTHON", short: "PY", color: "#ffd23f", desc: "Spread" },
  { name: "REACT", short: "RE", color: "#4de2ff", desc: "Homing" },
  { name: "AWS", short: "AWS", color: "#c58bff", desc: "Pierce" },
  { name: "FLUTTER", short: "FL", color: "#7dff8a", desc: "Rapid" },
] as const;

export const STAGES = [
  { name: "RÉSUMÉ SCREEN", boss: "ATS FILTER" },
  { name: "ONLINE ASSESSMENT", boss: "THE TIMER" },
  { name: "TECH INTERVIEW", boss: "WHITEBOARD" },
  { name: "HR ROUND", boss: "CULTURE FIT" },
] as const;

const RANKS = ["APPLICANT", "SHORTLISTED", "ASSESSMENT PASSED", "FINAL ROUND", "HIRED"];
const GLYPHS = "01{}<>/;=+$#&%".split("");
const BOSS_LABELS = ["O(n²)", "BFS?", "DP?", "N+1?", "P=NP?"];
const FONT = (px: number) => `bold ${px}px ui-monospace, Menlo, Consolas, monospace`;

export type Hud = { weapon: number; power: number; bombs: number; lives: number };
export type Summary = {
  score: number;
  stage: number;
  loop: number;
  cleared: number;
  rank: string;
  offer: boolean;
  skills: number[];
  maxCombo: number;
  kills: number;
};
export type Hooks = {
  onHud: (h: Hud) => void;
  onJoke: () => void;
  onOffer: () => void;
  onOver: (s: Summary) => void;
  onStage: (label: string) => void;
};
/** `invincible` and `stage`/`loop` exist for testing; the UI never sets them. */
export type StartOpts = { stage?: number; loop?: number; invincible?: boolean };
export interface Game {
  start(o?: StartOpts): void;
  destroy(): void;
  pointer(x: number, y: number, touch: boolean): void;
  key(k: string, down: boolean): boolean;
  bomb(): void;
  setSound(on: boolean): void;
  setReduce(on: boolean): void;
}

type Mode = "idle" | "playing" | "over";
type Phase = "intro" | "waves" | "warning" | "boss" | "clear";
type EType = "spam" | "ats" | "ghost" | "unpaid" | "yrs" | "boss";

interface Player {
  x: number;
  y: number;
  invuln: number;
  lives: number;
  weapon: number;
  power: number;
  fire: number;
  bombs: number;
  dead: boolean;
  bank: number;
  shots: number;
}
interface PB {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  r: number;
  pierce: number;
  skill: number;
  homing: boolean;
  life: number;
  dead: boolean;
  hit: number[];
}
interface EB {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  label: string;
  dead: boolean;
  grazed: boolean;
}
interface Enemy {
  id: number;
  type: EType;
  x: number;
  y: number;
  bx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  t: number;
  fire: number;
  flash: number;
  dead: boolean;
  amp: number;
  freq: number;
  ph: number;
  life: number;
  a: number;
  b: number;
  c: number;
  bk: number;
  years: number;
}
interface Pickup {
  x: number;
  y: number;
  kind: "skill" | "pizza" | "bomb";
  skill: number;
  t: number;
  dead: boolean;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}
interface Ring {
  x: number;
  y: number;
  max: number;
  life: number;
  t: number;
  color: string;
  width: number;
}
interface Txt {
  x: number;
  y: number;
  s: string;
  color: string;
  size: number;
  life: number;
  max: number;
}
interface Stream {
  x: number;
  y: number;
  v: number;
  a: number;
  chars: string[];
}
interface World {
  time: number;
  p: Player;
  pb: PB[];
  eb: EB[];
  en: Enemy[];
  pk: Pickup[];
  pt: Particle[];
  rg: Ring[];
  tx: Txt[];
  streams: Stream[];
  score: number;
  combo: number;
  comboT: number;
  maxCombo: number;
  kills: number;
  stage: number;
  loop: number;
  phase: Phase;
  phaseT: number;
  stageT: number;
  spawnT: number;
  yrsDone: boolean;
  freeze: number;
  shake: number;
  flash: number;
  bT: number;
  bMax: number;
  bText: string;
  bSub: string;
  nextId: number;
  skills: number[];
  offered: boolean;
  cleared: number;
  overT: number;
  reported: boolean;
  joke: boolean;
  bombT: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function newWorld(): World {
  const streams: Stream[] = [];
  for (let i = 0; i < 26; i++) {
    streams.push({
      x: 8 + Math.random() * (W - 16),
      y: Math.random() * H,
      v: rnd(18, 60),
      a: rnd(0.05, 0.16),
      chars: Array.from({ length: 6 }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]),
    });
  }
  return {
    time: 0,
    p: {
      x: W / 2,
      y: H - 52,
      invuln: 0,
      lives: 3,
      weapon: 0,
      power: 1,
      fire: 0,
      bombs: 2,
      dead: false,
      bank: 0,
      shots: 0,
    },
    pb: [],
    eb: [],
    en: [],
    pk: [],
    pt: [],
    rg: [],
    tx: [],
    streams,
    score: 0,
    combo: 0,
    comboT: 0,
    maxCombo: 0,
    kills: 0,
    stage: 1,
    loop: 0,
    phase: "intro",
    phaseT: 0,
    stageT: 0,
    spawnT: 0.4,
    yrsDone: false,
    freeze: 0,
    shake: 0,
    flash: 0,
    bT: 0,
    bMax: 1,
    bText: "",
    bSub: "",
    nextId: 1,
    skills: [0, 0, 0, 0],
    offered: false,
    cleared: 0,
    overT: 0,
    reported: false,
    joke: false,
    bombT: 0,
  };
}

// ---------------------------------------------------------------- sound

function makeSfx() {
  let ac: AudioContext | null = null;
  let on = false;
  let noise: AudioBuffer | null = null;

  const get = (): AudioContext | null => {
    if (!on) return null;
    if (!ac) {
      const C =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      try {
        ac = new C();
      } catch {
        return null;
      }
    }
    if (ac.state === "suspended") void ac.resume();
    return ac;
  };

  const tone = (f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) => {
    const a = get();
    if (!a) return;
    const t0 = a.currentTime + delay;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur);
  };

  const boom = (dur: number, vol: number) => {
    const a = get();
    if (!a) return;
    if (!noise) {
      noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = a.createBufferSource();
    const g = a.createGain();
    const f = a.createBiquadFilter();
    s.buffer = noise;
    f.type = "lowpass";
    f.frequency.setValueAtTime(1400, a.currentTime);
    f.frequency.exponentialRampToValueAtTime(120, a.currentTime + dur);
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    s.connect(f);
    f.connect(g);
    g.connect(a.destination);
    s.start();
    s.stop(a.currentTime + dur);
  };

  return {
    set: (v: boolean) => {
      on = v;
    },
    shoot: () => tone(820, 420, 0.04, "square", 0.01),
    hit: () => tone(260, 180, 0.03, "square", 0.012),
    kill: () => boom(0.18, 0.05),
    big: () => boom(0.7, 0.12),
    pickup: () => {
      tone(520, 520, 0.07, "triangle", 0.05);
      tone(780, 780, 0.07, "triangle", 0.05, 0.06);
      tone(1040, 1040, 0.1, "triangle", 0.05, 0.12);
    },
    hurt: () => {
      tone(220, 60, 0.35, "sawtooth", 0.07);
      boom(0.3, 0.08);
    },
    bomb: () => {
      tone(120, 900, 0.5, "sawtooth", 0.05);
      boom(0.6, 0.09);
    },
    warn: () => {
      tone(440, 440, 0.18, "square", 0.04);
      tone(330, 330, 0.18, "square", 0.04, 0.22);
      tone(440, 440, 0.18, "square", 0.04, 0.44);
    },
    clear: () => {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.14, "square", 0.05, i * 0.1));
    },
    start: () => {
      get();
    },
  };
}

// ---------------------------------------------------------------- game

export function createGame(
  canvas: HTMLCanvasElement,
  hooks: Hooks,
  init: { reduce: boolean; sound: boolean },
): Game {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) {
    return {
      start() {},
      destroy() {},
      pointer() {},
      key: () => false,
      bomb() {},
      setSound() {},
      setReduce() {},
    };
  }
  const c: CanvasRenderingContext2D = maybeCtx;

  let w = newWorld();
  let mode: Mode = "idle";
  let invincible = false;
  let reduce = init.reduce;
  const sfx = makeSfx();
  sfx.set(init.sound);

  const keys = { left: false, right: false, up: false, down: false };
  let usePointer = false;
  let tx = W / 2;
  let ty = H - 60;
  let raf = 0;
  let alive = true;
  let last = 0;
  let sfxGate = 0;

  const diff = () => w.loop * 4 + (w.stage - 1);
  const stageNum = () => w.loop * 4 + w.stage;
  const accent = () => ACCENT[(w.stage - 1) % 4];
  const live = (e: Enemy) => !e.dead && e.t >= 0;
  const mult = () => 1 + Math.min(7, Math.floor(w.combo / 6));
  const aim = (x: number, y: number) => Math.atan2(w.p.y - y, w.p.x - x);
  const findBoss = () => w.en.find((e) => e.type === "boss" && !e.dead);

  const hud = () => {
    if (mode !== "playing") return;
    hooks.onHud({ weapon: w.p.weapon, power: w.p.power, bombs: w.p.bombs, lives: w.p.lives });
  };

  // ---- fx helpers
  const shake = (v: number) => {
    if (!reduce) w.shake = Math.max(w.shake, v);
  };
  const flash = (v: number) => {
    if (!reduce) w.flash = Math.max(w.flash, v);
  };
  const banner = (text: string, sub: string, t = 2.2) => {
    w.bText = text;
    w.bSub = sub;
    w.bT = t;
    w.bMax = t;
  };
  const text = (x: number, y: number, s: string, color = PAPER, size = 7) => {
    if (w.tx.length > 40) return;
    w.tx.push({ x, y, s, color, size, life: 0.9, max: 0.9 });
  };
  const burst = (x: number, y: number, n: number, color: string, spd = 90, life = 0.6, size = 2) => {
    const count = Math.ceil(n * (reduce ? 0.5 : 1));
    for (let i = 0; i < count; i++) {
      if (w.pt.length > 520) break;
      const a = rnd(0, TAU);
      const s = rnd(spd * 0.25, spd);
      w.pt.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: rnd(life * 0.5, life),
        max: life,
        size: rnd(size * 0.6, size * 1.4),
        color,
      });
    }
  };
  const ringFx = (x: number, y: number, max: number, color: string, life = 0.45, width = 2) => {
    w.rg.push({ x, y, max, life, t: 0, color, width });
  };

  // ---- enemy bullets
  const ebul = (x: number, y: number, a: number, spd: number, r = 2.6, label = "") => {
    if (w.eb.length > 650) return;
    w.eb.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r,
      label,
      dead: false,
      grazed: false,
    });
  };
  const fan = (x: number, y: number, n: number, spread: number, spd: number, r = 2.6) => {
    const base = aim(x, y);
    for (let i = 0; i < n; i++) ebul(x, y, base + (i - (n - 1) / 2) * spread, spd, r);
  };
  const ring = (x: number, y: number, n: number, spd: number, off = 0, r = 2.6) => {
    for (let i = 0; i < n; i++) ebul(x, y, off + (i / n) * TAU, spd, r);
  };
  const wall = (y: number, spd: number) => {
    const cols = Math.floor(W / 16);
    const gap = 2 + Math.floor(Math.random() * (cols - 4));
    for (let i = 0; i < cols; i++) {
      if (Math.abs(i - gap) <= 1) continue;
      ebul(8 + i * 16, y, Math.PI / 2, spd, 3.2);
    }
  };

  // ---- enemies
  const mk = (type: EType, x: number, y: number): Enemy => {
    const d = diff();
    const sc = 1 + 0.2 * d;
    let hp = 1 + 0.1 * d;
    let r = 7;
    if (type === "ats") {
      hp = 4 * sc;
      r = 8;
    } else if (type === "ghost") {
      hp = 3 * sc;
      r = 8;
    } else if (type === "unpaid") {
      hp = 14 * sc;
      r = 11;
    } else if (type === "yrs") {
      hp = 34 * sc;
      r = 15;
    } else if (type === "boss") {
      hp = (180 + 30 * ((w.stage - 1) % 4)) * (1 + 0.22 * d);
      r = 24;
    }
    const e: Enemy = {
      id: w.nextId++,
      type,
      x,
      y,
      bx: x,
      vy: 0,
      r,
      hp,
      maxHp: hp,
      t: 0,
      fire: rnd(0.6, 1.4),
      flash: 0,
      dead: false,
      amp: 0,
      freq: 2,
      ph: 0,
      life: 0,
      a: 0,
      b: 0,
      c: 0,
      bk: (w.stage - 1) % 4,
      years: 5,
    };
    w.en.push(e);
    return e;
  };

  const spamLine = () => {
    const n = Math.min(10, 5 + Math.floor(diff() / 2));
    const bx = rnd(50, W - 50);
    const amp = rnd(25, 48);
    const freq = rnd(1.6, 2.3);
    const vy = 62 + 3 * diff();
    for (let i = 0; i < n; i++) {
      const e = mk("spam", bx, -14);
      e.t = -i * 0.2;
      e.amp = amp;
      e.freq = freq;
      e.vy = vy;
    }
  };
  const spamWall = () => {
    const n = 9;
    const gap = 1 + Math.floor(Math.random() * (n - 2));
    for (let i = 0; i < n; i++) {
      if (i === gap) continue;
      const e = mk("spam", 24 + i * ((W - 48) / (n - 1)), -14);
      e.vy = 48 + 2 * diff();
    }
  };
  const atsV = () => {
    const k = Math.min(5, 3 + Math.floor(diff() / 5));
    for (let i = 0; i < k; i++) {
      const sx = W / 2 + (i - (k - 1) / 2) * 52;
      const e = mk("ats", sx, -14);
      e.t = -i * 0.25;
      e.a = 40 + Math.abs(i - (k - 1) / 2) * 16;
      e.life = 8;
    }
  };
  const ghosts = () => {
    for (let i = 0; i < 3; i++) {
      const e = mk("ghost", rnd(40, W - 40), -14);
      e.t = -i * 0.7;
      e.vy = 34 + 2 * diff();
      e.ph = rnd(0, TAU);
    }
  };
  const unpaidPair = () => {
    for (const fx of [0.28, 0.72]) {
      const e = mk("unpaid", W * fx, -16);
      e.fire = rnd(1.2, 2);
    }
  };
  const pickFormation = () => {
    const si = w.loop > 0 ? 3 : w.stage - 1;
    const list: [number, () => void][] = [
      [5, spamLine],
      [3, atsV],
    ];
    if (si >= 1) {
      list.push([2, ghosts]);
      list.push([2, unpaidPair]);
    }
    if (si >= 2) list.push([2, spamWall]);
    let tot = 0;
    for (const l of list) tot += l[0];
    let r = Math.random() * tot;
    for (const l of list) {
      r -= l[0];
      if (r <= 0) {
        l[1]();
        return;
      }
    }
    list[0][1]();
  };

  // ---- pickups
  const drop = (x: number, y: number, chance: number) => {
    if (mode !== "playing" || Math.random() > chance) return;
    const r = Math.random();
    if (r < 0.1 && w.p.lives < 5) w.pk.push({ x, y, kind: "pizza", skill: 0, t: 0, dead: false });
    else if (r < 0.2) w.pk.push({ x, y, kind: "bomb", skill: 0, t: 0, dead: false });
    else
      w.pk.push({
        x,
        y,
        kind: "skill",
        skill: Math.floor(Math.random() * 4),
        t: 0,
        dead: false,
      });
  };

  // ---- scoring
  const award = (base: number, x: number, y: number) => {
    w.combo++;
    w.comboT = 2.2;
    w.maxCombo = Math.max(w.maxCombo, w.combo);
    const m = mult();
    const v = base * m;
    w.score += v;
    text(x, y - 8, `+${v}`, m > 1 ? SIGNAL : PAPER, m > 2 ? 9 : 7);
  };

  const kill = (e: Enemy) => {
    e.dead = true;
    w.kills++;
    const isBoss = e.type === "boss";
    burst(e.x, e.y, isBoss ? 110 : e.type === "spam" ? 10 : 22, isBoss ? accent() : e.type === "ghost" ? PAPER : SIGNAL, isBoss ? 220 : 120, isBoss ? 1.1 : 0.7, 2.2);
    ringFx(e.x, e.y, isBoss ? 120 : e.r * 2.6, isBoss ? accent() : PAPER, isBoss ? 0.8 : 0.35);
    const value = { spam: 10, ats: 30, ghost: 40, unpaid: 60, yrs: 200, boss: 1000 }[e.type];
    if (mode === "playing") award(value * (isBoss ? stageNum() : 1), e.x, e.y);
    if (isBoss) sfx.big();
    else sfx.kill();
    if (e.type === "spam") drop(e.x, e.y, 0.05);
    else if (e.type === "ats") drop(e.x, e.y, 0.18);
    else if (e.type === "ghost") drop(e.x, e.y, 0.14);
    else if (e.type === "unpaid") drop(e.x, e.y, 0.6);
    else if (e.type === "yrs") {
      text(e.x, e.y - 18, "EXPERIENCE NOT REQUIRED", SIGNAL, 8);
      shake(0.9);
      w.freeze = 0.08;
      for (let i = 0; i < 3; i++) drop(e.x + (i - 1) * 16, e.y, 1);
      w.pk.push({ x: e.x, y: e.y, kind: "bomb", skill: 0, t: 0, dead: false });
    } else if (isBoss) onBossDown(e);
  };

  const damage = (e: Enemy, d: number, x: number, y: number, quiet = false): boolean => {
    if (e.type === "ghost" && 0.55 + 0.45 * Math.sin(e.t * 3 + e.ph) < 0.35) {
      burst(x, y, 2, PAPER, 40, 0.2, 1.2);
      return false;
    }
    if (e.type === "boss" && e.t < 1.6) return false;
    e.hp -= d;
    e.flash = 0.06;
    if (!quiet) {
      burst(x, y, 1, PAPER, 60, 0.25, 1.4);
      if (sfxGate <= 0) {
        sfx.hit();
        sfxGate = 0.05;
      }
    }
    if (e.type === "yrs" && !w.joke && mode === "playing") {
      w.joke = true;
      shake(0.8);
      banner("IMPOSSIBLE BOSS LEVEL!", "5 YRS EXP FOR ENTRY LEVEL", 2.4);
      hooks.onJoke();
    }
    if (e.hp <= 0 && !e.dead) kill(e);
    return true;
  };

  // ---- player
  const hitPlayer = () => {
    const p = w.p;
    if (mode !== "playing" || invincible || p.invuln > 0 || p.dead) return;
    p.lives--;
    p.invuln = 2.2;
    p.power = Math.max(1, p.power - 1);
    w.combo = 0;
    burst(p.x, p.y, 30, PAPER, 150, 0.8, 2.2);
    ringFx(p.x, p.y, 70, SIGNAL, 0.5, 3);
    shake(1);
    flash(0.8);
    w.freeze = 0.09;
    sfx.hurt();
    for (const b of w.eb) {
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 80 * 80) {
        b.dead = true;
        burst(b.x, b.y, 2, HOT, 50, 0.3, 1.4);
      }
    }
    if (p.lives <= 0) {
      p.dead = true;
      mode = "over";
      w.overT = 0;
      burst(p.x, p.y, 90, SIGNAL, 220, 1.2, 2.4);
      ringFx(p.x, p.y, 140, PAPER, 0.9, 3);
      shake(1);
      sfx.big();
    }
    hud();
  };

  const fireWeapon = () => {
    const p = w.p;
    const pw = p.power;
    const push = (x: number, y: number, vx: number, vy: number, dmg: number, r: number, pierce = 0, homing = false) => {
      if (w.pb.length > 300) return;
      w.pb.push({ x, y, vx, vy, dmg, r, pierce, skill: p.weapon, homing, life: 2, dead: false, hit: [] });
    };
    if (p.weapon === 0) {
      const n = 1 + 2 * pw;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.11;
        push(p.x, p.y - 10, Math.sin(a) * 340, -Math.cos(a) * 340, 1, 2.2);
      }
      p.fire = 0.17;
    } else if (p.weapon === 1) {
      const n = 1 + pw;
      for (let i = 0; i < n; i++) {
        const o = i - (n - 1) / 2;
        push(p.x + o * 9, p.y - 6, o * 45, -250, 1.3, 2.6, 0, true);
      }
      p.fire = 0.2;
    } else if (p.weapon === 2) {
      push(p.x, p.y - 10, 0, -440, 3, 3 + pw, pw + 1);
      p.fire = 0.26;
    } else {
      const n = 1 + pw;
      for (let i = 0; i < n; i++) {
        const o = i - (n - 1) / 2;
        push(p.x + o * 7, p.y - 10, o * 6, -390, 0.55, 1.8);
      }
      p.fire = 0.075;
    }
    p.shots++;
    if (p.shots % 4 === 0 && mode === "playing") sfx.shoot();
  };

  const doBomb = () => {
    const p = w.p;
    if (mode !== "playing" || p.bombs <= 0 || w.bombT > 0 || p.dead) return;
    p.bombs--;
    w.bombT = 0.7;
    p.invuln = Math.max(p.invuln, 1.4);
    shake(0.8);
    flash(0.7);
    text(p.x, p.y - 22, "git revert HEAD", PAPER, 8);
    ringFx(p.x, p.y, 300, PAPER, 0.7, 4);
    sfx.bomb();
    hud();
  };

  // ---- stage flow
  const announceStage = () => {
    const s = STAGES[(w.stage - 1) % 4];
    const label = `STAGE ${stageNum()}`;
    banner(label, s.name + (w.loop > 0 ? ` · LOOP ${w.loop + 1}` : ""));
    hooks.onStage(`${label}: ${s.name}`);
  };

  function onBossDown(e: Enemy) {
    for (const b of w.eb) {
      b.dead = true;
      burst(b.x, b.y, 1, HOT, 60, 0.4, 1.4);
    }
    shake(1);
    flash(0.9);
    w.freeze = 0.14;
    w.phase = "clear";
    w.phaseT = 0;
    w.cleared++;
    sfx.clear();
    for (let i = 0; i < 4; i++) drop(e.x + (i - 1.5) * 22, e.y, 1);
    banner("STAGE CLEAR", `${STAGES[e.bk].boss} DEFEATED`, 3);
    if (w.stage === 4 && !w.offered) {
      w.offered = true;
      hooks.onOffer();
    }
  }

  const nextStage = () => {
    w.stage++;
    if (w.stage > 4) {
      w.stage = 1;
      w.loop++;
    }
    w.phase = "intro";
    w.phaseT = 0;
    w.stageT = 0;
    w.yrsDone = false;
    announceStage();
  };

  const updateDirector = (dt: number) => {
    w.phaseT += dt;
    switch (w.phase) {
      case "intro":
        if (w.phaseT > 2.2) {
          w.phase = "waves";
          w.phaseT = 0;
          w.stageT = 0;
          w.spawnT = 0.3;
        }
        break;
      case "waves": {
        w.stageT += dt;
        w.spawnT -= dt;
        if (w.spawnT <= 0 && w.stageT < STAGE_LEN && w.en.length < 16) {
          pickFormation();
          w.spawnT = Math.max(1.2, 2.8 - 0.12 * diff() - 0.1 * (w.stage - 1)) + rnd(0, 0.6);
        }
        if (!w.yrsDone && (w.stage > 1 || w.loop > 0) && w.stageT > 18) {
          w.yrsDone = true;
          const e = mk("yrs", W / 2, -24);
          e.a = 66;
        }
        if (w.stageT >= STAGE_LEN) {
          const active = w.en.filter((e) => !e.dead).length;
          if (active < 3 || w.stageT > STAGE_LEN + 6) {
            w.phase = "warning";
            w.phaseT = 0;
            banner("WARNING", `${STAGES[(w.stage - 1) % 4].boss} APPROACHING`, 2.4);
            sfx.warn();
            shake(0.4);
          }
        }
        break;
      }
      case "warning":
        if (w.phaseT > 2.4) {
          const b = mk("boss", W / 2, -40);
          b.t = 0;
          w.phase = "boss";
          w.phaseT = 0;
        }
        break;
      case "clear":
        if (w.phaseT > 3.2) nextStage();
        break;
      default:
        break;
    }
  };

  // ---- enemy AI
  const bossAI = (e: Enemy, dt: number) => {
    const d = diff();
    const m = Math.min(2.2, 1 + 0.1 * d);
    const sp = Math.min(140, 72 + 4 * d);
    const lp = w.loop;
    const hpF = e.hp / e.maxHp;
    if (e.t < 1.6) {
      e.y += (72 - e.y) * Math.min(1, dt * 2.5);
      return;
    }
    if (e.bk === 0) {
      e.x = W / 2 + Math.sin(e.t * 0.7) * 95;
      e.y = 72 + Math.sin(e.t * 1.3) * 4;
      e.a -= dt;
      if (e.a <= 0) {
        e.a = 1.15 / m;
        fan(e.x, e.y + 16, 3 + Math.min(4, lp * 2) + (hpF < 0.5 ? 2 : 0), 0.28, sp + 25);
      }
      e.b -= dt;
      if (e.b <= 0) {
        e.b = 3.4 / m;
        wall(e.y + 22, sp * 0.8);
      }
      if (hpF < 0.5) {
        e.c -= dt;
        if (e.c <= 0) {
          e.c = 2.8 / m;
          ring(e.x, e.y, 12 + lp * 2, sp * 0.9, rnd(0, TAU));
        }
      }
    } else if (e.bk === 1) {
      e.x = W / 2 + Math.sin(e.t * 0.9) * 60;
      e.y = 74 + Math.sin(e.t * 1.7) * 8;
      e.a -= dt;
      if (e.a <= 0) {
        e.a = 0.1 / m;
        e.c += 0.37;
        ebul(e.x, e.y + 10, e.c, sp, 2.4);
        if (hpF < 0.6) ebul(e.x, e.y + 10, e.c + Math.PI, sp, 2.4);
      }
      e.b -= dt;
      if (e.b <= 0) {
        e.b = 3.6 / m;
        ring(e.x, e.y, 16 + lp * 2, sp * 0.85, aim(e.x, e.y));
      }
    } else if (e.bk === 2) {
      e.x = W / 2 + Math.sin(e.t * 0.6) * 115;
      e.y = 72;
      e.a -= dt;
      if (e.a <= 0) {
        e.a = 0.85 / m;
        fan(e.x, e.y + 20, 5 + lp, 0.2, sp + 35);
      }
      e.b -= dt;
      if (e.b <= 0) {
        e.b = 3.8 / m;
        const base = aim(e.x, e.y + 20);
        for (let i = -1; i <= 1; i++) {
          ebul(e.x, e.y + 20, base + i * 0.4, sp * 0.75, 6, BOSS_LABELS[Math.floor(Math.random() * BOSS_LABELS.length)]);
        }
      }
      if (hpF < 0.4) {
        e.c -= dt;
        if (e.c <= 0) {
          e.c = 0.28 / m;
          ebul(rnd(10, W - 10), -4, Math.PI / 2, sp * 0.9, 2.4);
        }
      }
    } else {
      e.x = W / 2 + Math.sin(e.t * 0.5) * 85;
      e.y = 76 + Math.sin(e.t * 1.1) * 6;
      e.a -= dt;
      if (e.a <= 0) {
        e.a = 0.12 / m;
        e.c += 0.3;
        ebul(e.x, e.y + 8, e.c, sp, 2.4);
        ebul(e.x, e.y + 8, e.c + Math.PI, sp, 2.4);
      }
      e.b -= dt;
      if (e.b <= 0) {
        e.b = 3.2 / m;
        wall(e.y + 26, sp * 0.8);
      }
      if (hpF < 0.35) {
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = 1.1 / m;
          fan(e.x, e.y + 16, 7, 0.22, sp + 40);
        }
      }
    }
  };

  const updateEnemy = (e: Enemy, dt: number) => {
    e.flash = Math.max(0, e.flash - dt);
    if (e.t < 0) {
      e.t += dt;
      return;
    }
    e.t += dt;
    const d = diff();
    switch (e.type) {
      case "spam":
        e.x = e.bx + e.amp * Math.sin(e.t * e.freq + e.ph);
        e.y += e.vy * dt;
        if (e.y > H + 20) e.dead = true;
        break;
      case "ats":
        e.life -= dt;
        if (e.life > 0) {
          e.y += (e.a - e.y) * Math.min(1, dt * 2.2);
          e.x = e.bx + Math.sin(e.t * 1.4) * 10;
          e.fire -= dt;
          if (e.fire <= 0 && e.y > e.a - 6) {
            e.fire = rnd(1.4, 2.2) / (1 + 0.05 * d);
            ebul(e.x, e.y + 6, aim(e.x, e.y), Math.min(130, 85 + 3 * d));
          }
        } else {
          e.y -= 70 * dt;
          if (e.y < -24) e.dead = true;
        }
        break;
      case "ghost":
        e.bx += (w.p.x - e.bx) * dt * 0.35;
        e.x = e.bx + Math.sin(e.t * 1.6 + e.ph) * 26;
        e.y += e.vy * dt;
        if (e.y > H + 20) e.dead = true;
        break;
      case "unpaid":
        e.y += (e.y < 64 ? 50 : 10) * dt;
        e.x = e.bx + Math.sin(e.t * 0.8) * 14;
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = 2.6 / (1 + 0.04 * d);
          ring(e.x, e.y, 10, Math.min(110, 66 + 3 * d), rnd(0, TAU));
        }
        if (e.y > H + 24) e.dead = true;
        break;
      case "yrs":
        e.y += (e.a - e.y) * Math.min(1, dt * 1.5);
        e.x = W / 2 + Math.sin(e.t * 0.9) * 110;
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = 1.5 / (1 + 0.04 * d);
          fan(e.x, e.y + 10, 3 + (d > 6 ? 2 : 0), 0.3, 95);
        }
        e.years = 5 + Math.floor((1 - e.hp / e.maxHp) * 7);
        break;
      case "boss":
        bossAI(e, dt);
        break;
    }
  };

  // ---- main update
  const updateBg = (dt: number) => {
    for (const s of w.streams) {
      s.y += s.v * dt;
      if (s.y - s.chars.length * 9 > H) {
        s.y = -rnd(0, 60);
        s.x = 8 + Math.random() * (W - 16);
        s.chars[Math.floor(Math.random() * s.chars.length)] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
    }
  };

  const updateFx = (dt: number) => {
    for (const q of w.pt) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 1 - 1.5 * dt;
      q.vy *= 1 - 1.5 * dt;
      q.life -= dt;
    }
    w.pt = w.pt.filter((q) => q.life > 0);
    for (const r of w.rg) r.t += dt;
    w.rg = w.rg.filter((r) => r.t < r.life);
    for (const t of w.tx) {
      t.y -= 18 * dt;
      t.life -= dt;
    }
    w.tx = w.tx.filter((t) => t.life > 0);
    w.shake = Math.max(0, w.shake - dt * 2.6);
    w.flash = Math.max(0, w.flash - dt * 3);
    if (w.bT > 0) w.bT -= dt;
  };

  const updatePlayer = (dt: number) => {
    const p = w.p;
    const px = p.x;
    if (mode === "idle") {
      p.x = W / 2 + Math.sin(w.time * 0.8) * 90;
      p.y = H - 52;
      p.weapon = Math.floor(w.time / 5) % 4;
      p.power = 2;
    } else if (!p.dead) {
      const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (kx || ky) {
        usePointer = false;
        const n = Math.hypot(kx, ky);
        p.x += (kx / n) * 175 * dt;
        p.y += (ky / n) * 175 * dt;
      } else if (usePointer) {
        p.x += (tx - p.x) * Math.min(1, dt * 16);
        p.y += (ty - p.y) * Math.min(1, dt * 16);
      }
      p.x = clamp(p.x, 10, W - 10);
      p.y = clamp(p.y, 96, H - 16);
    }
    p.bank += (clamp((p.x - px) / Math.max(dt, 0.001) / 200, -1, 1) - p.bank) * Math.min(1, dt * 10);
    p.invuln = Math.max(0, p.invuln - dt);
    if (!p.dead) {
      p.fire -= dt;
      if (p.fire <= 0) fireWeapon();
    }
  };

  const updatePlayerBullets = (dt: number) => {
    for (const b of w.pb) {
      if (b.homing) {
        let best: Enemy | null = null;
        let bd = 160 * 160;
        for (const e of w.en) {
          if (!live(e) || e.y < 0) continue;
          const dd = (e.x - b.x) ** 2 + (e.y - b.y) ** 2;
          if (dd < bd) {
            bd = dd;
            best = e;
          }
        }
        if (best) {
          const sp = Math.hypot(b.vx, b.vy);
          const cur = Math.atan2(b.vy, b.vx);
          const des = Math.atan2(best.y - b.y, best.x - b.x);
          const diffA = Math.atan2(Math.sin(des - cur), Math.cos(des - cur));
          const na = cur + clamp(diffA, -5 * dt, 5 * dt);
          b.vx = Math.cos(na) * sp;
          b.vy = Math.sin(na) * sp;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.y < -10 || b.x < -10 || b.x > W + 10 || b.life <= 0) {
        b.dead = true;
        continue;
      }
      for (const e of w.en) {
        if (!live(e) || b.hit.includes(e.id)) continue;
        const dx = e.x - b.x;
        const dy = e.y - b.y;
        const rr = e.r + b.r;
        if (dx * dx + dy * dy <= rr * rr) {
          if (damage(e, b.dmg, b.x, b.y)) {
            b.hit.push(e.id);
            b.pierce--;
            if (b.pierce < 0) {
              b.dead = true;
              break;
            }
          } else {
            b.dead = true;
            break;
          }
        }
      }
    }
    w.pb = w.pb.filter((b) => !b.dead);
  };

  const updateEnemyBullets = (dt: number) => {
    const p = w.p;
    for (const b of w.eb) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -24 || b.x > W + 24 || b.y < -24 || b.y > H + 24) {
        b.dead = true;
        continue;
      }
      if (mode !== "playing" || p.dead || p.invuln > 0) continue;
      const d2 = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
      const hr = b.r + PR;
      if (d2 < hr * hr) {
        b.dead = true;
        hitPlayer();
      } else if (!b.grazed && d2 < (b.r + 13) ** 2) {
        b.grazed = true;
        w.score += 3;
        w.comboT = Math.max(w.comboT, 1.2);
        burst(b.x, b.y, 1, PAPER, 30, 0.2, 1.2);
      }
    }
    w.eb = w.eb.filter((b) => !b.dead);
  };

  const updatePickups = (dt: number) => {
    const p = w.p;
    for (const k of w.pk) {
      k.t += dt;
      k.y += 34 * dt;
      const dx = p.x - k.x;
      const dy = p.y - k.y;
      const dist = Math.hypot(dx, dy);
      if (!p.dead && mode === "playing") {
        if (dist < 48) {
          k.x += (dx / dist) * 140 * dt;
          k.y += (dy / dist) * 140 * dt;
        }
        if (dist < 11) {
          k.dead = true;
          if (k.kind === "skill") {
            if (p.weapon === k.skill) p.power = Math.min(3, p.power + 1);
            else p.weapon = k.skill;
            w.skills[k.skill]++;
            w.score += 50;
            text(k.x, k.y - 8, `+${SKILLS[k.skill].name}`, SKILLS[k.skill].color, 8);
          } else if (k.kind === "pizza") {
            p.lives = Math.min(5, p.lives + 1);
            text(k.x, k.y - 8, "FREE PIZZA +1", "#ffd23f", 8);
          } else {
            p.bombs = Math.min(5, p.bombs + 1);
            text(k.x, k.y - 8, "+ROLLBACK", PAPER, 8);
          }
          ringFx(k.x, k.y, 26, PAPER, 0.3);
          sfx.pickup();
          hud();
        }
      }
      if (k.y > H + 12) k.dead = true;
    }
    w.pk = w.pk.filter((k) => !k.dead);
  };

  const step = (dtRaw: number) => {
    const dt = Math.min(dtRaw, 1 / 30);
    w.time += dt;
    sfxGate -= dt;
    updateBg(dt);

    if (w.freeze > 0) {
      w.freeze -= dt;
      return;
    }

    if (mode === "idle") {
      w.spawnT -= dt;
      if (w.spawnT <= 0) {
        spamLine();
        w.spawnT = 2.6;
      }
    }

    if (mode === "playing") {
      updateDirector(dt);
      w.comboT -= dt;
      if (w.comboT <= 0) w.combo = 0;
      if (w.bombT > 0) {
        w.bombT -= dt;
        const rad = (1 - w.bombT / 0.7) * 300;
        for (const b of w.eb) {
          if (!b.dead && (b.x - w.p.x) ** 2 + (b.y - w.p.y) ** 2 < rad * rad) {
            b.dead = true;
            burst(b.x, b.y, 1, PAPER, 50, 0.3, 1.4);
          }
        }
        for (const e of w.en) {
          if (live(e) && (e.x - w.p.x) ** 2 + (e.y - w.p.y) ** 2 < rad * rad) {
            damage(e, (e.type === "boss" ? 22 : 40) * dt, e.x, e.y, true);
          }
        }
      }
    }

    if (mode === "over") {
      w.overT += dt;
      if (w.overT > 1.5 && !w.reported) {
        w.reported = true;
        hooks.onOver(summary());
      }
    }

    updatePlayer(dt);
    for (const e of w.en) updateEnemy(e, dt);
    updatePlayerBullets(dt);

    // enemies ramming the player
    const p = w.p;
    if (mode === "playing" && !p.dead) {
      for (const e of w.en) {
        if (!live(e)) continue;
        const rr = e.r * 0.75 + PR;
        if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < rr * rr) {
          if (e.type === "ghost" && 0.55 + 0.45 * Math.sin(e.t * 3 + e.ph) < 0.35) continue;
          hitPlayer();
          if (e.type !== "boss" && e.type !== "yrs" && e.type !== "unpaid") kill(e);
        }
      }
    }
    w.en = w.en.filter((e) => !e.dead);

    updateEnemyBullets(dt);
    updatePickups(dt);
    updateFx(dt);
  };

  function summary(): Summary {
    return {
      score: w.score,
      stage: stageNum(),
      loop: w.loop,
      cleared: w.cleared,
      rank: RANKS[Math.min(w.cleared, 4)],
      offer: w.offered,
      skills: w.skills.slice(),
      maxCombo: w.maxCombo,
      kills: w.kills,
    };
  }

  // ---------------------------------------------------------------- render

  const heart = (x: number, y: number, full: boolean) => {
    const rows = [".XX.XX.", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
    c.fillStyle = full ? SIGNAL : "rgba(244,239,230,0.25)";
    for (let r = 0; r < rows.length; r++) {
      for (let q = 0; q < 7; q++) {
        if (rows[r][q] === "X") c.fillRect(x + q * 2, y + r * 2, 2, 2);
      }
    }
  };

  const drawBg = () => {
    c.fillStyle = INK;
    c.fillRect(0, 0, W, H);
    const ac = accent();
    c.strokeStyle = ac;
    c.globalAlpha = 0.07;
    c.lineWidth = 1;
    const off = (w.time * 28) % 24;
    c.beginPath();
    for (let y = -24 + off; y < H; y += 24) {
      c.moveTo(0, y + 0.5);
      c.lineTo(W, y + 0.5);
    }
    for (let x = 0; x <= W; x += 32) {
      c.moveTo(x + 0.5, 0);
      c.lineTo(x + 0.5, H);
    }
    c.stroke();
    c.font = FONT(8);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = ac;
    for (const s of w.streams) {
      c.globalAlpha = s.a;
      for (let i = 0; i < s.chars.length; i++) c.fillText(s.chars[i], s.x, s.y - i * 9);
    }
    c.globalAlpha = 1;
  };

  const drawEnemy = (e: Enemy) => {
    c.save();
    c.translate(Math.round(e.x), Math.round(e.y));
    const fl = e.flash > 0;
    c.lineWidth = 1.5;
    c.textAlign = "center";
    c.textBaseline = "middle";
    switch (e.type) {
      case "spam":
        c.fillStyle = fl ? "#fff" : PAPER;
        c.fillRect(-8, -6, 16, 12);
        c.strokeStyle = INK;
        c.strokeRect(-8, -6, 16, 12);
        c.beginPath();
        c.moveTo(-8, -6);
        c.lineTo(0, 1);
        c.lineTo(8, -6);
        c.stroke();
        c.fillStyle = SIGNAL;
        c.beginPath();
        c.arc(8, -6, 3.2, 0, TAU);
        c.fill();
        break;
      case "ats":
        c.fillStyle = fl ? PAPER : INK;
        c.strokeStyle = accent();
        c.fillRect(-9, -7, 18, 14);
        c.strokeRect(-9, -7, 18, 14);
        c.fillStyle = SIGNAL;
        c.fillRect(-6, -2, 12, 4);
        c.fillStyle = PAPER;
        c.fillRect(-1 + Math.sin(e.t * 4) * 4, -2, 2, 4);
        c.beginPath();
        c.moveTo(0, -7);
        c.lineTo(0, -11);
        c.stroke();
        break;
      case "ghost": {
        const al = 0.55 + 0.45 * Math.sin(e.t * 3 + e.ph);
        c.globalAlpha = clamp(al, 0.15, 1);
        c.fillStyle = fl ? "#fff" : PAPER;
        c.beginPath();
        c.arc(0, -1, 8, Math.PI, 0);
        c.lineTo(8, 8);
        for (let i = 0; i < 4; i++) c.lineTo(8 - (i + 1) * 4, i % 2 ? 8 : 5);
        c.closePath();
        c.fill();
        c.fillStyle = INK;
        c.fillRect(-4, -4, 2, 3);
        c.fillRect(2, -4, 2, 3);
        c.globalAlpha = 1;
        break;
      }
      case "unpaid":
        c.fillStyle = fl ? PAPER : INK;
        c.strokeStyle = SIGNAL;
        c.setLineDash([3, 2]);
        c.fillRect(-20, -10, 40, 20);
        c.strokeRect(-20, -10, 40, 20);
        c.setLineDash([]);
        c.fillStyle = SIGNAL;
        c.font = FONT(8);
        c.fillText("UNPAID", 0, -2);
        c.fillStyle = PAPER;
        c.fillText("WORK", 0, 6);
        break;
      case "yrs":
        c.fillStyle = fl ? PAPER : "#b3270a";
        c.strokeStyle = PAPER;
        c.lineWidth = 2.5;
        c.fillRect(-34, -14, 68, 28);
        c.strokeRect(-34, -14, 68, 28);
        c.fillStyle = fl ? "#b3270a" : PAPER;
        c.font = FONT(10);
        c.fillText(`${e.years} YRS EXP`, 0, -3);
        c.font = FONT(6);
        c.fillText("ENTRY LEVEL", 0, 7);
        break;
      case "boss":
        drawBoss(e, fl);
        break;
    }
    c.restore();
  };

  const drawBoss = (e: Enemy, fl: boolean) => {
    const ac = ACCENT[e.bk];
    const hpF = e.hp / e.maxHp;
    c.lineWidth = 2.5;
    c.strokeStyle = ac;
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (e.bk === 0) {
      c.fillStyle = fl ? PAPER : INK;
      c.beginPath();
      c.moveTo(-44, -18);
      c.lineTo(44, -18);
      c.lineTo(10, 20);
      c.lineTo(-10, 20);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = SIGNAL;
      c.fillRect(Math.sin(e.t * 3) * 34 - 2, -14, 4, 22);
      c.fillStyle = fl ? INK : PAPER;
      c.font = FONT(9);
      c.fillText("ATS", 0, -8);
      c.fillStyle = SIGNAL;
      c.beginPath();
      c.arc(0, 12, 3, 0, TAU);
      c.fill();
    } else if (e.bk === 1) {
      c.fillStyle = fl ? PAPER : INK;
      c.fillRect(-36, -18, 72, 36);
      c.strokeRect(-36, -18, 72, 36);
      const s = Math.max(0, Math.floor(hpF * 99));
      c.fillStyle = SIGNAL;
      c.font = FONT(20);
      c.fillText(`00:${String(s).padStart(2, "0")}`, 0, -1);
      c.fillStyle = PAPER;
      c.font = FONT(6);
      c.fillText("TIME REMAINING", 0, 12);
    } else if (e.bk === 2) {
      c.strokeStyle = PAPER;
      c.beginPath();
      c.moveTo(-30, 16);
      c.lineTo(-36, 26);
      c.moveTo(30, 16);
      c.lineTo(36, 26);
      c.stroke();
      c.strokeStyle = ac;
      c.fillStyle = fl ? "#fff" : PAPER;
      c.fillRect(-44, -24, 88, 40);
      c.strokeRect(-44, -24, 88, 40);
      c.strokeStyle = INK;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-36, -12);
      c.lineTo(-10, -12);
      c.moveTo(-36, 8);
      c.lineTo(-20, 8);
      c.moveTo(14, -14);
      c.lineTo(36, 6);
      c.stroke();
      c.fillStyle = INK;
      c.font = FONT(13);
      c.fillText(hpF > 0.5 ? "O(n²)" : "O(n!)", 0, -2);
    } else {
      c.fillStyle = fl ? "#fff" : PAPER;
      c.beginPath();
      c.arc(0, 0, 24, 0, TAU);
      c.fill();
      c.stroke();
      c.fillStyle = INK;
      c.fillRect(-10, -8, 4, 7);
      c.fillRect(6, -8, 4, 7);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      if (hpF > 0.35) c.arc(0, 4, 10, 0.15 * Math.PI, 0.85 * Math.PI);
      else c.arc(0, 18, 10, 1.15 * Math.PI, 1.85 * Math.PI);
      c.stroke();
      c.fillStyle = SIGNAL;
      c.beginPath();
      c.moveTo(-4, 24);
      c.lineTo(4, 24);
      c.lineTo(0, 32);
      c.closePath();
      c.fill();
    }
    if (fl) {
      c.globalCompositeOperation = "lighter";
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.beginPath();
      c.arc(0, 0, 26, 0, TAU);
      c.fill();
      c.globalCompositeOperation = "source-over";
    }
  };

  const drawPlayer = () => {
    const p = w.p;
    if (p.dead) return;
    if (p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0) return;
    c.save();
    c.translate(Math.round(p.x), Math.round(p.y));
    c.globalCompositeOperation = "lighter";
    const f = 4 + Math.random() * 5;
    c.fillStyle = SIGNAL;
    c.beginPath();
    c.moveTo(-3, 8);
    c.lineTo(0, 8 + f + 4);
    c.lineTo(3, 8);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.beginPath();
    c.moveTo(-1.5, 8);
    c.lineTo(0, 8 + f);
    c.lineTo(1.5, 8);
    c.fill();
    c.globalCompositeOperation = "source-over";
    const b = p.bank * 5;
    c.fillStyle = PAPER;
    c.beginPath();
    c.moveTo(0, -12);
    c.lineTo(11 + b, 9);
    c.lineTo(0, 4);
    c.lineTo(-11 + b, 9);
    c.closePath();
    c.fill();
    c.fillStyle = "#cfc6b4";
    c.beginPath();
    c.moveTo(0, -12);
    c.lineTo(0, 4);
    c.lineTo(-11 + b, 9);
    c.closePath();
    c.fill();
    c.fillStyle = SKILLS[p.weapon].color;
    c.fillRect(-1, -7, 2, 8);
    c.fillStyle = SIGNAL;
    c.beginPath();
    c.arc(0, 2, 2.2, 0, TAU);
    c.fill();
    c.restore();
  };

  const drawBullets = () => {
    c.globalCompositeOperation = "lighter";
    for (const b of w.pb) {
      const col = SKILLS[b.skill].color;
      c.strokeStyle = col;
      c.lineWidth = b.r * 1.5;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(b.x, b.y);
      c.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
      c.stroke();
      c.globalAlpha = 0.22;
      c.fillStyle = col;
      c.beginPath();
      c.arc(b.x, b.y, b.r * 2.4, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }
    for (const b of w.eb) {
      if (b.label) continue;
      c.globalAlpha = 0.3;
      c.fillStyle = SIGNAL;
      c.beginPath();
      c.arc(b.x, b.y, b.r * 2.2, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = HOT;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, TAU);
      c.fill();
    }
    c.globalCompositeOperation = "source-over";
    c.lineCap = "butt";
    for (const b of w.eb) {
      if (b.x < -20) continue;
      if (!b.label) {
        c.fillStyle = PAPER;
        c.beginPath();
        c.arc(b.x, b.y, b.r * 0.45, 0, TAU);
        c.fill();
      } else {
        const wd = b.label.length * 4.6 + 8;
        c.fillStyle = SIGNAL;
        c.strokeStyle = PAPER;
        c.lineWidth = 1.5;
        c.fillRect(b.x - wd / 2, b.y - 6, wd, 12);
        c.strokeRect(b.x - wd / 2, b.y - 6, wd, 12);
        c.fillStyle = PAPER;
        c.font = FONT(8);
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(b.label, b.x, b.y + 0.5);
      }
    }
  };

  const drawPickups = () => {
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const k of w.pk) {
      const x = k.x + Math.sin(k.t * 4) * 2;
      const y = k.y;
      let col: string = PAPER;
      let label = "";
      if (k.kind === "skill") {
        col = SKILLS[k.skill].color;
        label = SKILLS[k.skill].short;
      } else if (k.kind === "pizza") {
        col = "#ffd23f";
        label = "♥";
      } else label = "R";
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.3;
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, 13, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
      c.fillStyle = INK;
      c.strokeStyle = col;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 8, 0, TAU);
      c.fill();
      c.stroke();
      c.fillStyle = col;
      c.font = FONT(label.length > 2 ? 5 : 7);
      c.fillText(label, x, y + 0.5);
    }
  };

  const drawFx = () => {
    c.globalCompositeOperation = "lighter";
    for (const q of w.pt) {
      c.globalAlpha = clamp(q.life / q.max, 0, 1);
      c.fillStyle = q.color;
      c.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size);
    }
    for (const r of w.rg) {
      const k = r.t / r.life;
      c.globalAlpha = (1 - k) * 0.9;
      c.strokeStyle = r.color;
      c.lineWidth = r.width * (1 - k * 0.6);
      c.beginPath();
      c.arc(r.x, r.y, r.max * k, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const t of w.tx) {
      c.globalAlpha = clamp(t.life / t.max, 0, 1);
      c.font = FONT(t.size);
      c.fillStyle = INK;
      c.fillText(t.s, t.x + 1, t.y + 1);
      c.fillStyle = t.color;
      c.fillText(t.s, t.x, t.y);
    }
    c.globalAlpha = 1;
  };

  const drawHud = () => {
    c.textBaseline = "top";
    c.textAlign = "left";
    c.font = FONT(9);
    c.fillStyle = PAPER;
    c.fillText(`SCORE ${String(w.score).padStart(6, "0")}`, 6, 5);
    if (w.combo >= 2) {
      c.fillStyle = SIGNAL;
      c.fillText(`x${mult()}  ${w.combo} COMBO`, 6, 16);
      c.fillRect(6, 27, clamp(w.comboT / 2.2, 0, 1) * 50, 2);
    }
    c.textAlign = "right";
    for (let i = 0; i < Math.max(3, w.p.lives); i++) heart(W - 8 - 16 * (i + 1) + 2, 5, i < w.p.lives);
    c.fillStyle = PAPER;
    c.font = FONT(7);
    c.fillText("ROLLBACK", W - 6 - w.p.bombs * 9 - 4, 19);
    for (let i = 0; i < w.p.bombs; i++) {
      c.strokeStyle = PAPER;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(W - 10 - i * 9, 22, 3, 0, TAU);
      c.stroke();
    }
    c.textAlign = "left";
    c.font = FONT(7);
    c.fillStyle = "rgba(244,239,230,0.55)";
    c.fillText(`STAGE ${stageNum()} · ${STAGES[(w.stage - 1) % 4].name}`, 6, H - 11);

    const boss = findBoss();
    if (boss) {
      const x0 = 56;
      const bw = W - 112;
      c.fillStyle = "rgba(244,239,230,0.18)";
      c.fillRect(x0, 36, bw, 5);
      c.fillStyle = ACCENT[boss.bk];
      c.fillRect(x0, 36, bw * clamp(boss.hp / boss.maxHp, 0, 1), 5);
      c.textAlign = "center";
      c.fillStyle = PAPER;
      c.fillText(STAGES[boss.bk].boss, W / 2, 25);
    }
  };

  const drawBanner = () => {
    if (w.bT <= 0) return;
    const el = w.bMax - w.bT;
    const a = clamp(Math.min(el * 6, w.bT * 3), 0, 1);
    c.save();
    c.globalAlpha = a;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = FONT(w.bText.length > 14 ? 17 : 22);
    const g = !reduce && Math.random() < 0.2 ? rnd(-3, 3) : 0;
    c.globalCompositeOperation = "lighter";
    if (!reduce) {
      c.fillStyle = "rgba(255,40,40,0.8)";
      c.fillText(w.bText, W / 2 - 1.5 + g, H * 0.36);
      c.fillStyle = "rgba(60,220,255,0.8)";
      c.fillText(w.bText, W / 2 + 1.5 - g, H * 0.36);
    }
    c.globalCompositeOperation = "source-over";
    c.lineWidth = 4;
    c.strokeStyle = INK;
    c.strokeText(w.bText, W / 2, H * 0.36);
    c.fillStyle = w.bText === "WARNING" ? SIGNAL : PAPER;
    c.fillText(w.bText, W / 2, H * 0.36);
    c.font = FONT(9);
    c.fillStyle = accent();
    c.fillText(w.bSub, W / 2, H * 0.36 + 20);
    c.restore();
  };

  const render = () => {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    drawBg();
    if (w.shake > 0) c.translate((Math.random() - 0.5) * w.shake * 7, (Math.random() - 0.5) * w.shake * 7);
    drawPickups();
    for (const e of w.en) if (live(e)) drawEnemy(e);
    drawBullets();
    drawPlayer();
    drawFx();
    c.restore();
    if (mode !== "idle") {
      drawHud();
      drawBanner();
    }
    if (w.flash > 0) {
      c.fillStyle = `rgba(244,239,230,${(w.flash * 0.25).toFixed(3)})`;
      c.fillRect(0, 0, W, H);
    }
  };

  const frame = (now: number) => {
    if (!alive) return;
    if (!last) last = now;
    const dt = (now - last) / 1000;
    last = now;
    step(dt);
    render();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    start(o?: StartOpts) {
      w = newWorld();
      mode = "playing";
      invincible = !!o?.invincible;
      if (o?.stage) w.stage = clamp(Math.floor(o.stage), 1, 4);
      if (o?.loop) w.loop = Math.max(0, Math.floor(o.loop));
      usePointer = false;
      keys.left = keys.right = keys.up = keys.down = false;
      sfx.start();
      announceStage();
      hud();
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
    },
    pointer(x, y, touch) {
      usePointer = true;
      tx = x;
      ty = y - (touch ? 34 : 0);
    },
    key(k, down) {
      switch (k) {
        case "ArrowLeft":
        case "a":
        case "A":
          keys.left = down;
          return true;
        case "ArrowRight":
        case "d":
        case "D":
          keys.right = down;
          return true;
        case "ArrowUp":
        case "w":
        case "W":
          keys.up = down;
          return true;
        case "ArrowDown":
        case "s":
        case "S":
          keys.down = down;
          return true;
        case " ":
        case "Shift":
        case "b":
        case "B":
        case "x":
        case "X":
          if (down) doBomb();
          return true;
        default:
          return false;
      }
    },
    bomb: doBomb,
    setSound(off) {
      sfx.set(!off);
    },
    setReduce(off) {
      reduce = !off;
    },
  };
}