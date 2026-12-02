import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useGithubStats } from "../../lib/github";
import Roll from "../Roll";
import type { Channel } from "./channels";

const ctaClass = "btn btn-primary btn-on-dark";
const ghostClass = "btn btn-ghost btn-on-dark";

const EYEBROW: Record<string, string> = {
  email: "Drop me a line",
  linkedin: "Let’s connect",
  github: "See the code",
  resume: "Take it with you",
  phone: "Prefer to talk?",
  call: "Pick a time",
};

// Random values live outside the component so rendering stays pure.
// Each burst is a fresh component (see the `key` below), so these are made once per burst.
function makeChips(id: number) {
  return Array.from({ length: 9 }, (_, i) => ({
    a: (i / 9) * Math.PI * 2 + Math.random() * 0.5,
    d: 34 + Math.random() * 22,
    s: (Math.random() - 0.5) * 300,
    key: `${id}-${i}`,
  }));
}

function Burst({ id }: { id: number }) {
  const [chips] = useState(() => makeChips(id));

  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
      {chips.map((c, i) => (
        <motion.span
          key={c.key}
          className={`absolute -ml-1 -mt-1 block h-2 w-2 border border-ink ${
            i % 2 ? "bg-paper" : "bg-signal"
          }`}
          initial={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }}
          animate={{
            x: Math.cos(c.a) * c.d,
            y: Math.sin(c.a) * c.d,
            scale: 0.2,
            opacity: 0,
            rotate: c.s,
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      ))}
    </span>
  );
}

function CopyButton({ text, reduce }: { text: string; reduce: boolean }) {
  const [copied, setCopied] = useState(false);
  const [burst, setBurst] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onClick = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // clipboard blocked: the text is still selectable on screen
    }
    setCopied(true);
    setBurst((b) => b + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <span className="relative inline-flex">
      <button type="button" onClick={onClick} className={ghostClass}>
        {copied ? "Copied!" : "Copy"}
      </button>
      {/* key: every click mounts a fresh burst with new random chips */}
      {burst > 0 && !reduce && <Burst key={burst} id={burst} />}
    </span>
  );
}

function Cta({ channel }: { channel: Channel }) {
  const arrow = channel.download ? "↓" : channel.newTab ? "↗" : "→";
  const glyph = channel.download ? "g-d" : channel.newTab ? "g-ne" : undefined;

  return (
    <a
      href={channel.href}
      {...(channel.newTab ? { target: "_blank", rel: "noreferrer" } : {})}
      {...(channel.download ? { download: true } : {})}
      className={ctaClass}
    >
      <Roll>{channel.cta}</Roll>
      <span aria-hidden="true" className={glyph}>
        {arrow}
      </span>
      {channel.newTab && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

function Count({ to, reduce }: { to: number; reduce: boolean }) {
  const mv = useMotionValue(reduce ? to : 0);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString("en-US"));

  useEffect(() => {
    if (reduce) {
      mv.set(to);
      return;
    }
    const controls = animate(mv, to, { duration: 1.2, ease: "easeOut" });
    return () => controls.stop();
  }, [to, reduce, mv]);

  return <motion.span>{text}</motion.span>;
}

function Tile({ label, n, reduce }: { label: string; n: number; reduce: boolean }) {
  return (
    <div className="rounded-xl border-2 border-paper/40 p-3">
      <p className="font-display text-4xl font-extrabold leading-none">
        <Count to={n} reduce={reduce} />
      </p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-paper/60">{label}</p>
    </div>
  );
}

function Doc({ reduce }: { reduce: boolean }) {
  const lines = [60, 90, 75, 85, 50];
  return (
    <div
      aria-hidden="true"
      className="relative h-36 w-28 shrink-0 -rotate-3 rounded-sm border-2 border-paper bg-paper p-3 shadow-[5px_5px_0_0_var(--color-signal)]"
    >
      <span className="block h-2 w-2/5 rounded-full bg-ink" />
      <div className="mt-3 space-y-2">
        {lines.map((w, i) => (
          <motion.span
            key={i}
            className="block h-1.5 origin-left rounded-full bg-ink/50"
            style={{ width: `${w}%` }}
            initial={reduce ? { opacity: 0 } : { scaleX: 0 }}
            animate={reduce ? { opacity: 1 } : { scaleX: 1 }}
            transition={{ duration: 0.4, delay: 0.2 + i * 0.12 }}
          />
        ))}
      </div>
      <span className="absolute -right-3 -top-3 rounded-full border-2 border-ink bg-signal px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-ink">
        PDF
      </span>
    </div>
  );
}

function GithubBody({
  channel,
  head,
  reduce,
}: {
  channel: Channel;
  head: ReactNode;
  reduce: boolean;
}) {
  const stats = useGithubStats();
  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      {head}
      {stats ? (
        <div className="grid grid-cols-2 gap-3">
          <Tile label="Repos" n={stats.repos} reduce={reduce} />
          <Tile label="Followers" n={stats.followers} reduce={reduce} />
        </div>
      ) : (
        <p className="text-sm text-paper/70">Code for most of the projects on this site.</p>
      )}
      <div>
        <Cta channel={channel} />
      </div>
    </div>
  );
}

export default function ChannelScreen({ channel, reduce }: { channel: Channel; reduce: boolean }) {
  const eyebrow = EYEBROW[channel.id];
  const head = (
    <div className="min-w-0">
      {eyebrow && (
        <p className="font-mono text-xs uppercase tracking-widest text-paper/60">{eyebrow}</p>
      )}
      <p className="mt-2 break-all font-display text-2xl font-extrabold leading-tight md:text-4xl">
        {channel.value}
      </p>
    </div>
  );

  if (channel.id === "github") {
    return <GithubBody channel={channel} head={head} reduce={reduce} />;
  }

  if (channel.id === "resume") {
    return (
      <div className="flex flex-1 flex-col justify-between gap-5">
        <div className="flex items-center gap-5">
          <Doc reduce={reduce} />
          {head}
        </div>
        <div>
          <Cta channel={channel} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      {head}
      <div className="flex flex-wrap items-center gap-3">
        <Cta channel={channel} />
        {channel.copy && <CopyButton text={channel.copy} reduce={reduce} />}
      </div>
    </div>
  );
}