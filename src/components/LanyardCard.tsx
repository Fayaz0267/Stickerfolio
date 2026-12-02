import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { SITE } from "../content/site";
import BusinessCard from "./BusinessCard";

/*
  The About section's card, as a hanging lanyard you can drag, throw and click to flip.

  - The three.js code is loaded only when the card scrolls into view, so it adds nothing to the
    first page load, and the drop-in plays where you can see it.
  - The front, back and strap are drawn here from your name, role, location, colours and fonts,
    so they always match the site. Nothing to export or upload.
  - Without WebGL it falls back to your old BusinessCard.
  - Once the card has settled it stops rendering, and it also stops while off screen
    (breeze is 0 on purpose: any breeze keeps it rendering all the time).
*/

const Lanyard = lazy(() => import("../lib/Lanyard"));
const DOTS = "radial-gradient(rgba(20,17,15,0.16) 1.5px, transparent 1.5px)";

// Your photo for the front of the card. Put the file in /public (or import it and use its URL here).
// If it is missing or can't be read, the card falls back to the orange starburst seal.
const PHOTO_URL = "/me.jpg";
// Which part of the photo stays in frame: 0 = left/top edge, 1 = right/bottom edge.
// A low y keeps the face and trims the bottom of a portrait.
const PHOTO_FOCUS = { x: 0.5, y: 0.25 };

type Palette = { ink: string; paper: string; signal: string; cobalt: string };
type Fonts = { display: string; mono: string };
type Assets = { front: string; back: string; strap: string; palette: Palette };

const FALLBACK: Palette = { ink: "#14110f", paper: "#f2efe8", signal: "#e8632b", cobalt: "#4747ff" };

/* ---------- Reading the site's colours and fonts ---------- */

// Any CSS colour (hex, rgb, oklch...) to #rrggbb, using the browser's own parser.
function toHex(value: string, fallback: string) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return fallback;
    ctx.fillStyle = "#010203";
    ctx.fillStyle = value;
    if (ctx.fillStyle === "#010203") return fallback; // not a colour the browser understands
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  } catch {
    return fallback;
  }
}

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) => {
    const v = css.getPropertyValue(name).trim();
    return v && !v.includes("var(") ? toHex(v, fallback) : fallback;
  };
  return {
    ink: get("--color-ink", FALLBACK.ink),
    paper: get("--color-paper", FALLBACK.paper),
    signal: get("--color-signal", FALLBACK.signal),
    cobalt: get("--color-cobalt", FALLBACK.cobalt),
  };
}

// Ask the page which fonts font-display and font-mono really are.
function readFonts(): Fonts {
  const family = (cls: string, fallback: string) => {
    const el = document.createElement("span");
    el.className = cls;
    el.style.position = "absolute";
    el.style.visibility = "hidden";
    document.body.appendChild(el);
    const f = getComputedStyle(el).fontFamily;
    el.remove();
    return f || fallback;
  };
  return {
    display: family("font-display", "system-ui, sans-serif"),
    mono: family("font-mono", "ui-monospace, monospace"),
  };
}

/* ---------- Drawing ---------- */

const W = 1024;
const H = 1440;

function mixHex(a: string, b: string, t: number) {
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [ar, ag, ab] = n(a);
  const [br, bg, bb] = n(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${[m(ar, br), m(ag, bg), m(ab, bb)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function spaced(ctx: CanvasRenderingContext2D, px: number) {
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function starburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points: number,
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  return { canvas, ctx };
}

type Info = { name: string; role: string; place: string; short: string };

/*
  Vertical layout of the front, top to bottom:
    header line ... seal ... name ... role ... footer (location pill + barcode)

  The name and role are placed starting from the footer and working upwards, so they can never run
  into the pill or the barcode. If the name needs more room than the seal leaves, it shrinks.
*/
const FOOT_TOP = 1280; // top edge of the pill and the barcode
const FOOT_GAP = 56; // role baseline sits this far above the footer
const ROLE_GAP = 70; // last line of the name to the role baseline
const ROLE_LINE = 46; // spacing between role lines, if the role wraps
const SEAL_Y = 530; // centre of the seal
const SEAL_R = 250; // outer radius of the seal
const SEAL_CLEAR = 44; // minimum gap between the seal and the top of the name

// Loads your photo. Resolves to null if it's missing or can't be read, so the card still draws.
function loadPhoto(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// The original seal: an orange starburst with your initials. Used when there is no photo.
function drawStarSeal(ctx: CanvasRenderingContext2D, p: Palette, f: Fonts, info: Info) {
  starburst(ctx, W / 2, SEAL_Y, SEAL_R, SEAL_R - 36, 12);
  ctx.fillStyle = p.signal;
  ctx.strokeStyle = p.ink;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, SEAL_Y, 156, 0, Math.PI * 2);
  ctx.fillStyle = p.paper;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 112px ${f.display}`;
  spaced(ctx, -2);
  ctx.fillText(info.short, W / 2, SEAL_Y + 6);
}

// Your photo in a round frame (black outline, white ring), with a small starburst sticker
// carrying your initials stuck on its lower corner.
function drawPhotoSeal(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  f: Fonts,
  info: Info,
  photo: HTMLImageElement,
) {
  const cx = W / 2;
  const cy = SEAL_Y;
  const r = 204; // radius of the photo itself

  ctx.fillStyle = p.ink;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.fill();

  // The photo, scaled to fill the circle and cropped around PHOTO_FOCUS.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = p.paper;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = Math.max((r * 2) / photo.width, (r * 2) / photo.height);
  const dw = photo.width * scale;
  const dh = photo.height * scale;
  ctx.drawImage(
    photo,
    cx - r - (dw - r * 2) * PHOTO_FOCUS.x,
    cy - r - (dh - r * 2) * PHOTO_FOCUS.y,
    dw,
    dh,
  );
  ctx.restore();

  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // The initials sticker.
  const sx = cx + 150;
  const sy = cy + 156;
  ctx.lineJoin = "round";
  starburst(ctx, sx, sy, 98, 82, 12);
  ctx.fillStyle = p.signal;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = p.ink;
  ctx.stroke();
  ctx.lineJoin = "miter";
  ctx.fillStyle = p.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 52px ${f.display}`;
  spaced(ctx, -1);
  ctx.fillText(info.short, sx, sy + 3);
}

function drawFront(p: Palette, f: Fonts, info: Info, photo: HTMLImageElement | null) {
  const { canvas, ctx } = makeCanvas(W, H);
  if (!ctx) return "";

  // Paper fading to a peach, like your card.
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, p.paper);
  g.addColorStop(1, mixHex(p.paper, p.signal, 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Frame. The top stays clear: the clip and the slot sit there.
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 10;
  roundRect(ctx, 28, 28, W - 56, H - 56, 64);
  ctx.stroke();

  ctx.fillStyle = p.ink;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `700 30px ${f.mono}`;
  spaced(ctx, 6);
  ctx.fillText("PORTFOLIO PASS", 90, 205);
  ctx.textAlign = "right";
  ctx.fillText(String(new Date().getFullYear()), W - 90, 205);
  ctx.fillRect(90, 232, W - 180, 4);

  // The seal: your photo if there is one, otherwise the starburst with your initials.
  if (photo) drawPhotoSeal(ctx, p, f, info, photo);
  else drawStarSeal(ctx, p, f, info);

  // Role: measured first, because everything above it is placed relative to it.
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 32px ${f.mono}`;
  spaced(ctx, 4);
  const roleLines = wrap(ctx, info.role.toUpperCase(), W - 180);
  const lastRoleBase = FOOT_TOP - FOOT_GAP;
  const firstRoleBase = lastRoleBase - (roleLines.length - 1) * ROLE_LINE;

  // Name: as large as fits between the seal and the role.
  const nameLastBase = firstRoleBase - ROLE_GAP;
  const nameLimit = SEAL_Y + SEAL_R + SEAL_CLEAR; // the top of the capitals must stay below this
  let size = 124;
  let nameLines: string[];
  let lineHeight: number;
  for (;;) {
    ctx.font = `800 ${size}px ${f.display}`;
    spaced(ctx, -3);
    nameLines = wrap(ctx, info.name, W - 180);
    lineHeight = Math.round(size * 0.95);
    const firstBase = nameLastBase - (nameLines.length - 1) * lineHeight;
    if (firstBase - size * 0.72 >= nameLimit || size <= 80) break;
    size -= 4;
  }

  ctx.fillStyle = p.ink;
  let y = nameLastBase - (nameLines.length - 1) * lineHeight;
  nameLines.forEach((line) => {
    ctx.fillText(line, 90, y);
    y += lineHeight;
  });

  ctx.font = `700 32px ${f.mono}`;
  spaced(ctx, 4);
  y = firstRoleBase;
  roleLines.forEach((line) => {
    ctx.fillText(line, 90, y);
    y += ROLE_LINE;
  });

  // Footer: location pill and a barcode made from the name. Both share one centre line.
  const place = info.place.toUpperCase();
  ctx.font = `700 28px ${f.mono}`;
  spaced(ctx, 3);
  const pillW = Math.min(ctx.measureText(place).width + 64, 470);
  roundRect(ctx, 90, FOOT_TOP, pillW, 78, 39);
  ctx.fillStyle = p.signal;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = p.ink;
  ctx.stroke();
  ctx.fillStyle = p.ink;
  ctx.textBaseline = "middle";
  ctx.fillText(place, 90 + 32, FOOT_TOP + 40);

  let x = W - 90;
  for (let i = 0; x > 620 && i < 80; i++) {
    const code = info.name.charCodeAt(i % info.name.length) + i * 7;
    const bar = 4 + (code % 4) * 3;
    ctx.fillRect(x - bar, FOOT_TOP + 5, bar, 68);
    x -= bar + 5 + (code % 3) * 2;
  }

  return canvas.toDataURL("image/png");
}

function drawBack(p: Palette, f: Fonts, info: Info) {
  const { canvas, ctx } = makeCanvas(W, H);
  if (!ctx) return "";

  ctx.fillStyle = p.ink;
  ctx.fillRect(0, 0, W, H);

  // The same dotted board as the Now section.
  ctx.fillStyle = "rgba(244,241,234,0.13)";
  for (let yy = 40; yy < H; yy += 44) {
    for (let xx = 40; xx < W; xx += 44) {
      ctx.beginPath();
      ctx.arc(xx, yy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = p.signal;
  ctx.lineWidth = 10;
  roundRect(ctx, 28, 28, W - 56, H - 56, 64);
  ctx.stroke();

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = p.paper;
  ctx.font = `700 30px ${f.mono}`;
  spaced(ctx, 6);
  ctx.fillText("OPEN TO WORK", 90, 205);
  ctx.fillStyle = p.signal;
  ctx.fillRect(90, 232, W - 180, 4);

  ctx.font = `800 150px ${f.display}`;
  spaced(ctx, -4);
  const lines: [string, string][] = [
    ["Let’s", p.paper],
    ["build", p.signal],
    ["something.", p.paper],
  ];
  let y = 520;
  lines.forEach(([text, color]) => {
    ctx.fillStyle = color;
    ctx.fillText(text, 90, y);
    y += 160;
  });

  ctx.fillStyle = p.paper;
  ctx.font = `700 32px ${f.mono}`;
  spaced(ctx, 4);
  ctx.fillText("INTERNSHIPS & FREELANCE", 90, 1130);

  ctx.font = `700 28px ${f.mono}`;
  spaced(ctx, 3);
  const label = `${info.short} — SAY HELLO`;
  const w = ctx.measureText(label).width + 64;
  roundRect(ctx, 90, 1230, w, 78, 39);
  ctx.fillStyle = p.signal;
  ctx.fill();
  ctx.fillStyle = p.ink;
  ctx.textBaseline = "middle";
  ctx.fillText(label, 90 + 32, 1270);

  return canvas.toDataURL("image/png");
}

// A wide strip: height spans the band, width repeats along it.
function drawStrap(p: Palette, f: Fonts, info: Info) {
  const SW = 1400;
  const SH = 192;
  const { canvas, ctx } = makeCanvas(SW, SH);
  if (!ctx) return "";

  ctx.fillStyle = p.ink;
  ctx.fillRect(0, 0, SW, SH);
  ctx.fillStyle = p.signal;
  ctx.fillRect(0, 14, SW, 8);
  ctx.fillRect(0, SH - 22, SW, 8);

  const items = [info.name.toUpperCase(), "FULL-STACK", "UI/UX"];
  ctx.font = `700 64px ${f.mono}`;
  spaced(ctx, 5);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const widths = items.map((t) => ctx.measureText(t).width);
  const gap = (SW - widths.reduce((a, b) => a + b, 0)) / items.length;

  let x = gap / 2;
  items.forEach((t, i) => {
    ctx.fillStyle = p.paper;
    ctx.fillText(t, x, SH / 2 + 2);
    x += widths[i];
    ctx.fillStyle = p.signal;
    ctx.beginPath();
    ctx.arc(x + gap / 2, SH / 2, 12, 0, Math.PI * 2);
    ctx.fill();
    x += gap;
  });

  return canvas.toDataURL("image/png");
}

/* ---------- Building everything once the card is about to be seen ---------- */

function useAssets(enabled: boolean) {
  const [assets, setAssets] = useState<Assets | null>(null);

  useEffect(() => {
    if (!enabled || assets) return;
    let alive = true;

    (async () => {
      const palette = readPalette();
      const fonts = readFonts();
      try {
        await document.fonts.ready;
        await Promise.all([
          document.fonts.load(`800 64px ${fonts.display}`),
          document.fonts.load(`700 30px ${fonts.mono}`),
        ]);
      } catch {
        /* draw with whatever is available */
      }
      if (!alive) return;
      const photo = await loadPhoto(PHOTO_URL);
      if (!alive) return;
      const info: Info = {
        name: SITE.name,
        role: SITE.role,
        place: SITE.location,
        short: SITE.shortName,
      };
      setAssets({
        front: drawFront(palette, fonts, info, photo),
        back: drawBack(palette, fonts, info),
        strap: drawStrap(palette, fonts, info),
        palette,
      });
    })();

    return () => {
      alive = false;
    };
  }, [enabled, assets]);

  return assets;
}

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/* ---------- Component ---------- */

export default function LanyardCard() {
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  // Start loading a little before it is fully on screen, so the drop-in is seen from the start.
  const near = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const webgl = useMemo(() => supportsWebGL(), []);
  const assets = useAssets(near && webgl);

  // No WebGL: keep the card you had.
  if (!webgl) return <BusinessCard />;

  return (
    <div className="w-full">
      <div
        ref={ref}
        className="relative h-[30rem] w-full overflow-hidden rounded-3xl border-2 border-ink bg-paper shadow-[6px_6px_0_0_var(--color-ink)] md:h-[36rem]"
        style={{ backgroundImage: DOTS, backgroundSize: "22px 22px" }}
      >
        {near && assets && (
          <Suspense
            fallback={
              <div className="grid h-full place-items-center font-mono text-xs uppercase tracking-widest opacity-60">
                Loading card
              </div>
            }
          >
            <Lanyard
              frontImage={assets.front}
              backImage={assets.back}
              strapImage={assets.strap}
              cardColor={assets.palette.paper}
              strapColor={assets.palette.ink}
              metal="gold"
              finish="glossy"
              size={0.62}
              breeze={0}
              intro={!reduce}
            />
          </Suspense>
        )}
      </div>

      <div className="mt-5 flex justify-center">
        <span className="rounded-full border-2 border-ink bg-paper px-4 py-1.5 font-mono text-xs uppercase tracking-widest text-ink shadow-[3px_3px_0_0_var(--color-ink)]">
          Drag me · Click to flip
        </span>
      </div>
    </div>
  );
}