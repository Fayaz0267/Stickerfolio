import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CalendarDays, Code2, FileText, Mail, Phone, Users } from "lucide-react";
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

const ICON: Record<string, LucideIcon> = {
  email: Mail,
  linkedin: Users,
  github: Code2,
  resume: FileText,
  phone: Phone,
  call: CalendarDays,
};

const pad = (n: number) => String(n).padStart(2, "0");

// One orchestrated reveal each time a channel is tuned in: the head lands first,
// then the actions. Nothing else on the screen moves on its own.
const rise = (reduce: boolean, step: number) =>
  reduce
    ? {}
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.35, delay: 0.05 + step * 0.1, ease: "easeOut" as const },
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

function CopyButton({ text, label, reduce }: { text: string; label: string; reduce: boolean }) {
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
        {copied ? "Copied!" : `Copy ${label}`}
      </button>
      <span role="status" className="sr-only">
        {copied ? `${label} copied to clipboard` : ""}
      </span>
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

function IconTile({ id }: { id: string }) {
  const Icon = ICON[id];
  if (!Icon) return null;
  return (
    <span
      aria-hidden="true"
      className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border-2 border-paper bg-signal text-ink shadow-[4px_4px_0_0_var(--color-paper)]"
    >
      <Icon className="h-7 w-7" strokeWidth={2.25} />
    </span>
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
      <motion.div {...rise(reduce, 1)}>
        {stats ? (
          <div className="grid grid-cols-2 gap-3">
            <Tile label="Repos" n={stats.repos} reduce={reduce} />
            <Tile label="Followers" n={stats.followers} reduce={reduce} />
          </div>
        ) : (
          <p className="text-sm text-paper/70">Code for most of the projects on this site.</p>
        )}
      </motion.div>
      <motion.div {...rise(reduce, 2)}>
        <Cta channel={channel} />
      </motion.div>
    </div>
  );
}

type Props = {
  channel: Channel;
  reduce: boolean;
  /** Optional: zero-based position on the dial, shown as the channel number. */
  index?: number;
};

export default function ChannelScreen({ channel, reduce, index }: Props) {
  const eyebrow = EYEBROW[channel.id];
  const isResume = channel.id === "resume";

  const head = (
    <motion.div className="flex min-w-0 items-center gap-4" {...rise(reduce, 0)}>
      {!isResume && <IconTile id={channel.id} />}
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-widest text-paper/60">
          {index !== undefined && (
            <span className="rounded border border-paper/40 px-1.5 py-0.5 text-paper">
              CH {pad(index + 1)}
            </span>
          )}
          {eyebrow}
        </p>
        <p className="mt-2 break-all font-display text-2xl font-extrabold leading-tight md:text-4xl">
          {channel.value}
        </p>
      </div>
    </motion.div>
  );

  if (channel.id === "github") {
    return <GithubBody channel={channel} head={head} reduce={reduce} />;
  }

  if (isResume) {
    return (
      <div className="flex flex-1 flex-col justify-between gap-5">
        <div className="flex items-center gap-5">
          <Doc reduce={reduce} />
          {head}
        </div>
        <motion.div {...rise(reduce, 1)}>
          <Cta channel={channel} />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      {head}
      <motion.div className="flex flex-wrap items-center gap-3" {...rise(reduce, 1)}>
        <Cta channel={channel} />
        {channel.copy && <CopyButton text={channel.copy} label={channel.label.toLowerCase()} reduce={reduce} />}
      </motion.div>
    </div>
  );
}