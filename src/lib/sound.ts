/*
  Synthesised sound for the site: no audio files at all.
  ------------------------------------------------------
  Everything is made live in the browser with the Web Audio API.

  Music    A calm, slow ambient bed in C major, with no drums and no beat. Warm chords swell in and
           out underneath a soft low drone, and every few seconds a gentle bell drifts over the top
           and fades into a dark, spacious echo. Very quiet and easy to work or read next to.
  Sounds   playHover()   a very soft blip (the pitch comes from the same scale as the music)
           playClick()   a rounded "pop", like popping a sticker
           playChime()   a short rising chime, for turning sound on
           playWhoosh()  an airy sweep, handy for page transitions

  Browsers only allow sound after the visitor has interacted with the page, so nothing starts until
  unlockSound() is called from a click, tap or key press (MusicToggle does this for you).

  Tweak the numbers just below to change the feel.
*/

/* ---------- Things you can change ---------- */

const BPM = 60; // slower = calmer
const MUSIC_LEVEL = 0.3; // overall music volume, 0 to 1
const SFX_LEVEL = 0.5; // overall volume of hover, click and chime sounds, 0 to 1
const BELL_CHANCE = 0.22; // how often a bell plays (chance per second). 0 = chords only

/* ---------- Music data ---------- */

const STEP = 60 / BPM / 2; // one eighth note, in seconds
const AHEAD = 0.2; // how far ahead the scheduler plans, in seconds
const BARS = 8; // the loop length, in bars
const PER_BAR = 8; // eighth-note steps in one bar

// Each chord lasts two bars. "notes" are MIDI numbers; "root" is the low drone note.
// Cmaj7, Am7, Fmaj7, G6: soft and open, nothing tense.
const CHORDS = [
  { root: 48, notes: [60, 64, 67, 71] },
  { root: 45, notes: [57, 60, 64, 67] },
  { root: 41, notes: [53, 57, 60, 64] },
  { root: 43, notes: [55, 59, 62, 64] },
];

const HOVER_NOTES = [72, 74, 76, 79, 81, 84]; // C major pentatonic

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- The audio engine ---------- */

type Engine = {
  ctx: AudioContext;
  music: GainNode; // everything the music makes goes through here (faded in and out)
  sfx: GainNode; // hover, click, chime and whoosh
  pluck: GainNode; // plucks and bells: goes to the music and into the echo
  noise: AudioBuffer; // one second of white noise, reused for drums and whooshes
};

let engine: Engine | null = null;
let enabled = true; // does the visitor want sound right now?
let timer: number | undefined;
let nextTime = 0;
let step = 0;
let lastHover = -1;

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

  const sfx = ctx.createGain();
  sfx.gain.value = SFX_LEVEL;
  sfx.connect(comp);

  // A soft, dark echo (a dotted eighth note long) that makes the plucks feel spacious.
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

  engine = { ctx, music, sfx, pluck, noise };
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

// A short puff of filtered noise: hats, rim shots and whooshes.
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

/* ---------- The music ---------- */

function scheduleStep(e: Engine, s: number, t0: number) {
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
    const note = chord.notes[Math.floor(Math.random() * chord.notes.length)] + (Math.random() < 0.35 ? 12 : 0);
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

// Plans the next few notes. Runs every 25 ms and always stays a little ahead of the audio clock.
function pump(e: Engine) {
  const now = e.ctx.currentTime;
  if (nextTime < now) nextTime = now + 0.05; // recover quietly after a stall
  while (nextTime < now + AHEAD) {
    scheduleStep(e, step, nextTime);
    nextTime += STEP;
    step = (step + 1) % (BARS * PER_BAR);
  }
}

function startMusic(e: Engine) {
  const t = e.ctx.currentTime;
  e.music.gain.cancelScheduledValues(t);
  e.music.gain.setValueAtTime(e.music.gain.value, t);
  e.music.gain.linearRampToValueAtTime(MUSIC_LEVEL, t + 1.5);
  if (timer !== undefined) return;
  nextTime = t + 0.15;
  step = 0;
  timer = window.setInterval(() => pump(e), 25);
}

function fadeOutMusic(e: Engine) {
  const t = e.ctx.currentTime;
  e.music.gain.cancelScheduledValues(t);
  e.music.gain.setValueAtTime(e.music.gain.value, t);
  e.music.gain.linearRampToValueAtTime(0, t + 0.25);
  // Once it has faded, stop planning notes. (If sound came back in the meantime, keep going.)
  window.setTimeout(() => {
    if (!enabled && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  }, 350);
}

function apply() {
  if (!engine) return;
  if (enabled) startMusic(engine);
  else fadeOutMusic(engine);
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

/** True while the music is actually playing. */
export function isSoundPlaying() {
  return engine !== null && enabled && engine.ctx.state === "running" && timer !== undefined;
}

/** Freeze everything, for example when the tab is hidden. */
export function pauseSound() {
  if (engine) engine.ctx.suspend().catch(() => {});
}

/** Carry on after pauseSound(), if the visitor still wants sound. */
export function resumeSound() {
  if (engine && enabled) engine.ctx.resume().catch(() => {});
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