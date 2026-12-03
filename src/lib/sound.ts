/*
  Synthesised sound for the site: no audio files at all.
  ------------------------------------------------------
  Everything is made live in the browser with the Web Audio API.

  Site music   A calm, slow ambient bed in C major, with no drums and no beat. Warm chords swell in
               and out under a soft low drone, and every few seconds a gentle bell drifts over the
               top into a dark, spacious echo.
  Game music   A light, bouncy arcade loop (a bright arpeggio, a round bass and a soft beat). It
               takes over from the site music while a game is running, then hands back.

  Interface    playHover()   a very soft blip (the pitch comes from the same scale as the music)
               playClick()   a rounded "pop", like popping a sticker
               playChime()   a short rising chime, for turning sound on
               playWhoosh()  an airy sweep, handy for page transitions

  Game         startGameMusic() / stopGameMusic()   switch to the game loop and back
               playStart()      a quick "ready, go" arpeggio
               playCatch(n)     a bright "ding" for catching a star. Pass the current streak (0, 1,
                                2...) and the pitch climbs with it, up to a point.
               playBug()        a low, buzzy "bzzt-bonk" for catching a bug
               playGameOver()   a slow, sinking phrase for losing
               playWin()        a happy little fanfare

  Browsers only allow sound after the visitor has interacted with the page, so nothing starts until
  unlockSound() is called from a click, tap or key press (MusicToggle does this for you). Muting
  with the sound button silences all of it, including the game.

  Tweak the numbers just below to change the feel.
*/

/* ---------- Things you can change ---------- */

const BPM = 60; // site music tempo. Slower = calmer
const MUSIC_LEVEL = 0.3; // site music volume, 0 to 1
const BELL_CHANCE = 0.22; // how often a bell plays (chance per second). 0 = chords only
const GAME_BPM = 112; // game music tempo
const GAME_LEVEL = 0.3; // game music volume, 0 to 1
const SFX_LEVEL = 0.5; // volume of hover, click and game sounds, 0 to 1

/* ---------- Music data ---------- */

const AHEAD = 0.2; // how far ahead the scheduler plans, in seconds
const PER_BAR = 8; // eighth-note steps in one bar

const STEP = 60 / BPM / 2; // one eighth note of the site music, in seconds
const BARS = 8; // site music loop length, in bars

// Site music: each chord lasts two bars. "notes" are MIDI numbers; "root" is the low drone note.
// Cmaj7, Am7, Fmaj7, G6: soft and open, nothing tense.
const CHORDS = [
  { root: 48, notes: [60, 64, 67, 71] },
  { root: 45, notes: [57, 60, 64, 67] },
  { root: 41, notes: [53, 57, 60, 64] },
  { root: 43, notes: [55, 59, 62, 64] },
];

const GAME_STEP = 60 / GAME_BPM / 2; // one eighth note of the game music
const GAME_BARS = 4; // game music loop length, in bars

// Game music: C, G, Am, F, one bar each. Bright, friendly, endlessly loopable.
const GAME_CHORDS = [
  { root: 48, notes: [60, 64, 67] },
  { root: 43, notes: [59, 62, 67] },
  { root: 45, notes: [57, 60, 64] },
  { root: 41, notes: [57, 60, 65] },
];
// Which of [note 1, note 2, note 3, note 1 an octave up] the arpeggio plays on each step.
const GAME_ARP = [0, 1, 2, 3, 2, 1, 2, 3];

const HOVER_NOTES = [72, 74, 76, 79, 81, 84]; // C major pentatonic
const CATCH_LADDER = [72, 74, 76, 79, 81, 84, 86, 88, 91]; // each catch in a streak climbs one rung

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- The audio engine ---------- */

type Kind = "ambient" | "game";

type Engine = {
  ctx: AudioContext;
  music: GainNode; // site music goes through here (faded in and out)
  game: GainNode; // game music goes through here
  sfx: GainNode; // hover, click, chime, whoosh and the game sounds
  pluck: GainNode; // bells: goes to the site music and into the echo
  noise: AudioBuffer; // one second of white noise, reused for drums and whooshes
};

type Track = { timer: number | undefined; nextTime: number; step: number };

let engine: Engine | null = null;
let enabled = true; // does the visitor want sound right now?
let gameOn = false; // is a game running? (switches which music plays)
let lastHover = -1;

const tracks: Record<Kind, Track> = {
  ambient: { timer: undefined, nextTime: 0, step: 0 },
  game: { timer: undefined, nextTime: 0, step: 0 },
};

const LEVEL: Record<Kind, number> = { ambient: MUSIC_LEVEL, game: GAME_LEVEL };
const FADE_IN: Record<Kind, number> = { ambient: 1.5, game: 0.4 };
const STEP_LEN: Record<Kind, number> = { ambient: STEP, game: GAME_STEP };
const LOOP_STEPS: Record<Kind, number> = { ambient: BARS * PER_BAR, game: GAME_BARS * PER_BAR };

function getEngine(): Engine | null {
  if (engine) return engine;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  const ctx = new Ctor();

  // A gentle compressor on the way out keeps everything smooth and stops any clipping.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  comp.connect(ctx.destination);

  const music = ctx.createGain();
  music.gain.value = 0;
  music.connect(comp);

  const game = ctx.createGain();
  game.gain.value = 0;
  game.connect(comp);

  const sfx = ctx.createGain();
  sfx.gain.value = SFX_LEVEL;
  sfx.connect(comp);

  // A soft, dark echo (a dotted eighth note long) that makes the bells feel spacious.
  const echoIn = ctx.createGain();
  echoIn.gain.value = 0.55;
  const delay = ctx.createDelay(2);
  delay.delayTime.value = STEP * 1.5;
  const damp = ctx.createBiquadFilter();
  damp.type = "lowpass";
  damp.frequency.value = 1400;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.45;
  echoIn.connect(delay);
  delay.connect(damp);
  damp.connect(feedback);
  feedback.connect(delay);
  damp.connect(music);

  const pluck = ctx.createGain();
  pluck.connect(music);
  pluck.connect(echoIn);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  engine = { ctx, music, game, sfx, pluck, noise };
  return engine;
}

/* ---------- Building blocks ---------- */

type ToneOpts = {
  type?: OscillatorType;
  freq: number;
  t: number; // start time
  dur: number; // how long it takes to die away after the attack
  gain: number;
  attack?: number;
  cutoff?: number; // low-pass filter, to soften the sound
  glideTo?: number; // slide the pitch to this frequency
  glideTime?: number;
  detune?: number;
};

// One note: an oscillator shaped by a fast attack and a smooth fade.
function tone(e: Engine, dest: AudioNode, o: ToneOpts) {
  const { ctx } = e;
  const attack = o.attack ?? 0.005;
  const osc = ctx.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, o.t);
  if (o.glideTo) {
    osc.frequency.exponentialRampToValueAtTime(o.glideTo, o.t + (o.glideTime ?? attack + o.dur));
  }
  if (o.detune) osc.detune.value = o.detune;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, o.t);
  env.gain.exponentialRampToValueAtTime(o.gain, o.t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, o.t + attack + o.dur);

  let out: AudioNode = osc;
  if (o.cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = o.cutoff;
    osc.connect(filter);
    out = filter;
  }
  out.connect(env);
  env.connect(dest);
  osc.start(o.t);
  osc.stop(o.t + attack + o.dur + 0.05);
  osc.onended = () => env.disconnect();
}

type BurstOpts = {
  type: BiquadFilterType;
  freq: number;
  sweepTo?: number;
  q?: number;
  t: number;
  dur: number;
  gain: number;
  attack?: number;
};

// A short puff of filtered noise: hats, thuds and whooshes.
function burst(e: Engine, dest: AudioNode, o: BurstOpts) {
  const { ctx } = e;
  const src = ctx.createBufferSource();
  src.buffer = e.noise;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = o.type;
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.freq, o.t);
  if (o.sweepTo) filter.frequency.exponentialRampToValueAtTime(o.sweepTo, o.t + o.dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, o.t);
  env.gain.exponentialRampToValueAtTime(o.gain, o.t + (o.attack ?? 0.003));
  env.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);
  src.start(o.t, Math.random() * 0.5);
  src.stop(o.t + o.dur + 0.05);
  src.onended = () => env.disconnect();
}

/* ---------- The site music ---------- */

function scheduleAmbient(e: Engine, s: number, t0: number) {
  const bar = Math.floor(s / PER_BAR);
  const i = s % PER_BAR;
  const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];

  // Pad and drone: a new chord swells in every two bars and overlaps the last one, so the
  // changes are smooth and you never hear a join.
  if (i === 0 && bar % 2 === 0) {
    const len = STEP * PER_BAR * 2;
    for (const n of chord.notes) {
      tone(e, e.music, {
        type: "sine",
        freq: midiHz(n),
        t: t0,
        attack: 2.5,
        dur: len - 1,
        gain: 0.03,
        cutoff: 900,
        detune: (Math.random() - 0.5) * 8,
      });
      tone(e, e.music, {
        type: "triangle",
        freq: midiHz(n),
        t: t0,
        attack: 3,
        dur: len - 1.5,
        gain: 0.01,
        cutoff: 700,
        detune: (Math.random() - 0.5) * 12,
      });
    }
    tone(e, e.music, {
      type: "sine",
      freq: midiHz(chord.root),
      t: t0,
      attack: 3,
      dur: len - 1.5,
      gain: 0.09,
      cutoff: 300,
    });
  }

  // A soft bell every now and then, from the current chord, drifting into the echo.
  if (i % 2 === 0 && Math.random() < BELL_CHANCE * (STEP * 2)) {
    const note =
      chord.notes[Math.floor(Math.random() * chord.notes.length)] + (Math.random() < 0.35 ? 12 : 0);
    tone(e, e.pluck, {
      type: "sine",
      freq: midiHz(note),
      t: t0,
      attack: 0.03,
      dur: 2.2,
      gain: 0.055 + Math.random() * 0.02,
      cutoff: 2000,
    });
  }
}

/* ---------- The game music ---------- */

function scheduleGame(e: Engine, s: number, t0: number) {
  const bar = Math.floor(s / PER_BAR);
  const i = s % PER_BAR;
  const chord = GAME_CHORDS[bar % GAME_CHORDS.length];
  const notes = [chord.notes[0], chord.notes[1], chord.notes[2], chord.notes[0] + 12];

  // Arpeggio: a soft triangle with just a touch of square for that arcade sparkle.
  const f = midiHz(notes[GAME_ARP[i]]);
  tone(e, e.game, { type: "triangle", freq: f, t: t0, attack: 0.004, dur: 0.18, gain: 0.1, cutoff: 2600 });
  tone(e, e.game, { type: "square", freq: f, t: t0, attack: 0.004, dur: 0.1, gain: 0.014, cutoff: 1800 });

  // Round, bouncy bass.
  if (i === 0 || i === 3 || i === 4) {
    tone(e, e.game, {
      type: "triangle",
      freq: midiHz(chord.root),
      t: t0,
      attack: 0.008,
      dur: 0.24,
      gain: 0.2,
      cutoff: 500,
    });
  }

  // Soft kick on the 1 and 3, quiet hats on the off-beats.
  if (i === 0 || i === 4) {
    tone(e, e.game, {
      type: "sine",
      freq: 140,
      glideTo: 48,
      glideTime: 0.12,
      t: t0,
      attack: 0.004,
      dur: 0.28,
      gain: 0.3,
    });
  }
  if (i % 2 === 1) {
    burst(e, e.game, { type: "highpass", freq: 7500, t: t0, dur: 0.03, gain: 0.03 });
  }

  // A high bell on the first beat of every bar.
  if (i === 0) {
    tone(e, e.game, {
      type: "sine",
      freq: midiHz(chord.notes[2] + 12),
      t: t0,
      attack: 0.005,
      dur: 0.5,
      gain: 0.04,
    });
  }
}

/* ---------- Running the music ---------- */

// Plans the next few notes. Runs every 25 ms and always stays a little ahead of the audio clock.
function pump(e: Engine, kind: Kind) {
  const tr = tracks[kind];
  const now = e.ctx.currentTime;
  if (tr.nextTime < now) tr.nextTime = now + 0.05; // recover quietly after a stall
  while (tr.nextTime < now + AHEAD) {
    if (kind === "ambient") scheduleAmbient(e, tr.step, tr.nextTime);
    else scheduleGame(e, tr.step, tr.nextTime);
    tr.nextTime += STEP_LEN[kind];
    tr.step = (tr.step + 1) % LOOP_STEPS[kind];
  }
}

// Which music should be heard right now, if any.
function wanted(kind: Kind) {
  return enabled && (kind === "game") === gameOn;
}

function busOf(e: Engine, kind: Kind) {
  return kind === "ambient" ? e.music : e.game;
}

function startTrack(e: Engine, kind: Kind) {
  const bus = busOf(e, kind);
  const t = e.ctx.currentTime;
  bus.gain.cancelScheduledValues(t);
  bus.gain.setValueAtTime(bus.gain.value, t);
  bus.gain.linearRampToValueAtTime(LEVEL[kind], t + FADE_IN[kind]);

  const tr = tracks[kind];
  if (tr.timer !== undefined) return;
  tr.nextTime = t + 0.15;
  tr.step = 0;
  tr.timer = window.setInterval(() => pump(e, kind), 25);
}

function stopTrack(e: Engine, kind: Kind) {
  const bus = busOf(e, kind);
  const t = e.ctx.currentTime;
  bus.gain.cancelScheduledValues(t);
  bus.gain.setValueAtTime(bus.gain.value, t);
  bus.gain.linearRampToValueAtTime(0, t + 0.25);

  // Once it has faded, stop planning notes. (If it was wanted again in the meantime, keep going.)
  window.setTimeout(() => {
    const tr = tracks[kind];
    if (!wanted(kind) && tr.timer !== undefined) {
      window.clearInterval(tr.timer);
      tr.timer = undefined;
    }
  }, 350);
}

function apply() {
  const e = engine;
  if (!e) return;
  (["ambient", "game"] as const).forEach((kind) => {
    if (wanted(kind)) startTrack(e, kind);
    else stopTrack(e, kind);
  });
}

/* ---------- Controls ---------- */

/** Call this from a click, tap or key press. Returns true once sound is allowed and running. */
export async function unlockSound(): Promise<boolean> {
  const e = getEngine();
  if (!e) return false;
  try {
    await e.ctx.resume();
  } catch {
    return false;
  }
  if (e.ctx.state !== "running") return false;
  apply();
  return true;
}

/** Turns all sound on or off (music and effects). The music fades in and out. */
export function setSoundEnabled(on: boolean) {
  enabled = on;
  apply();
}

/** True while some music is actually playing. */
export function isSoundPlaying() {
  return (
    engine !== null &&
    enabled &&
    engine.ctx.state === "running" &&
    (tracks.ambient.timer !== undefined || tracks.game.timer !== undefined)
  );
}

/** Freeze everything, for example when the tab is hidden. */
export function pauseSound() {
  if (engine) engine.ctx.suspend().catch(() => {});
}

/** Carry on after pauseSound(), if the visitor still wants sound. */
export function resumeSound() {
  if (engine && enabled) engine.ctx.resume().catch(() => {});
}

/** Switch from the site music to the game music. Call it when the game starts. */
export function startGameMusic() {
  gameOn = true;
  apply();
  void unlockSound(); // in case the game's Start button is the very first thing the visitor taps
}

/** Back to the site music. Call it when the game ends, and when the game section unmounts. */
export function stopGameMusic() {
  gameOn = false;
  apply();
}

/* ---------- Sound effects ---------- */

function ready(): Engine | null {
  return engine && enabled && engine.ctx.state === "running" ? engine : null;
}

/** A soft blip for hovering a link or button. The pitch changes so it sounds musical. */
export function playHover() {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  let n = Math.floor(Math.random() * HOVER_NOTES.length);
  if (n === lastHover) n = (n + 1) % HOVER_NOTES.length; // never the same note twice in a row
  lastHover = n;
  const f = midiHz(HOVER_NOTES[n]);
  tone(e, e.sfx, { type: "sine", freq: f, glideTo: f * 1.04, t, attack: 0.004, dur: 0.09, gain: 0.08 });
  tone(e, e.sfx, { type: "triangle", freq: f * 2, t, attack: 0.003, dur: 0.06, gain: 0.015 });
}

/** A rounded pop, like popping a sticker. */
export function playClick() {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  tone(e, e.sfx, { type: "sine", freq: 360, glideTo: 900, t, attack: 0.002, dur: 0.09, gain: 0.2 });
  burst(e, e.sfx, { type: "bandpass", freq: 2400, q: 0.8, t, dur: 0.025, gain: 0.04 });
}

/** A short rising chime. */
export function playChime() {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  [76, 79, 83].forEach((m, k) => {
    tone(e, e.sfx, {
      type: "triangle",
      freq: midiHz(m),
      t: t + k * 0.075,
      attack: 0.004,
      dur: 0.5,
      gain: 0.1,
      cutoff: 3000,
    });
  });
}

/** An airy sweep. Nice to play when a page transition starts. */
export function playWhoosh() {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  burst(e, e.sfx, {
    type: "bandpass",
    freq: 300,
    sweepTo: 3200,
    q: 0.8,
    t,
    attack: 0.18,
    dur: 0.55,
    gain: 0.22,
  });
}

/* ---------- Game sounds ---------- */

/** "Ready, go": a quick rising arpeggio for pressing Start. */
export function playStart() {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  [60, 64, 67, 72].forEach((m, k) => {
    tone(e, e.sfx, {
      type: "triangle",
      freq: midiHz(m),
      t: t + k * 0.07,
      attack: 0.004,
      dur: 0.22,
      gain: 0.13,
      cutoff: 3200,
    });
  });
  tone(e, e.sfx, { type: "sine", freq: midiHz(84), t: t + 0.28, attack: 0.004, dur: 0.3, gain: 0.05 });
}

/**
 * A bright "ding" for catching a star. Pass the current streak (0 for the first catch, 1 for the
 * next one in a row, and so on) and the pitch climbs a step each time, up to the top of the ladder.
 */
export function playCatch(streak = 0) {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  const rung = Math.min(Math.max(0, Math.floor(streak)), CATCH_LADDER.length - 1);
  const f = midiHz(CATCH_LADDER[rung]);
  tone(e, e.sfx, { type: "triangle", freq: f, t, attack: 0.003, dur: 0.16, gain: 0.16, cutoff: 4000 });
  tone(e, e.sfx, { type: "triangle", freq: f * 1.5, t: t + 0.07, attack: 0.003, dur: 0.22, gain: 0.14, cutoff: 4500 });
  tone(e, e.sfx, { type: "sine", freq: f * 3, t: t + 0.07, attack: 0.003, dur: 0.12, gain: 0.03 });
}

/** A low, buzzy "bzzt-bonk" for catching a bug. Clearly an error, but not harsh. */
export function playBug() {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  tone(e, e.sfx, {
    type: "square",
    freq: 190,
    glideTo: 150,
    t,
    attack: 0.003,
    dur: 0.1,
    gain: 0.12,
    cutoff: 1100,
  });
  tone(e, e.sfx, {
    type: "square",
    freq: 140,
    glideTo: 85,
    t: t + 0.09,
    attack: 0.003,
    dur: 0.2,
    gain: 0.14,
    cutoff: 900,
  });
  burst(e, e.sfx, { type: "lowpass", freq: 400, t: t + 0.09, dur: 0.12, gain: 0.1 });
}

/** A slow, sinking phrase for losing. */
export function playGameOver() {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  [67, 64, 60].forEach((m, k) => {
    tone(e, e.sfx, {
      type: "triangle",
      freq: midiHz(m),
      t: t + k * 0.2,
      attack: 0.01,
      dur: 0.3,
      gain: 0.16,
      cutoff: 2200,
    });
  });
  // The last note sags downwards and rings out.
  tone(e, e.sfx, {
    type: "triangle",
    freq: midiHz(55),
    glideTo: midiHz(55) * 0.88,
    glideTime: 1,
    t: t + 0.6,
    attack: 0.01,
    dur: 0.9,
    gain: 0.16,
    cutoff: 1800,
  });
  tone(e, e.sfx, { type: "sine", freq: midiHz(43), t: t + 0.6, attack: 0.02, dur: 1, gain: 0.12, cutoff: 300 });
}

/** A happy little fanfare, for winning. */
export function playWin() {
  const e = ready();
  if (!e) return;
  const t = e.ctx.currentTime;
  [60, 64, 67, 72, 76].forEach((m, k) => {
    tone(e, e.sfx, {
      type: "triangle",
      freq: midiHz(m),
      t: t + k * 0.08,
      attack: 0.004,
      dur: 0.25,
      gain: 0.13,
      cutoff: 3500,
    });
  });
  // Finish on a full, ringing chord.
  [72, 76, 79].forEach((m) => {
    tone(e, e.sfx, {
      type: "triangle",
      freq: midiHz(m),
      t: t + 0.45,
      attack: 0.01,
      dur: 0.8,
      gain: 0.1,
      cutoff: 3000,
    });
  });
}