import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const TZ = "Asia/Kolkata";
const IST_MINUTES = 330;

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const hourOnly = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "numeric",
  hour12: false,
});

function offsetText() {
  const diff = -new Date().getTimezoneOffset() - IST_MINUTES;
  if (diff === 0) return "Same time zone as me";
  const a = Math.abs(diff);
  const span = [Math.floor(a / 60) ? `${Math.floor(a / 60)}h` : "", a % 60 ? `${a % 60}m` : ""]
    .filter(Boolean)
    .join(" ");
  return `You’re ${span} ${diff > 0 ? "ahead of" : "behind"} me`;
}

export default function TimeChip() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 20000);
    return () => window.clearInterval(id);
  }, []);

  const hour = Number(hourOnly.format(now)) % 24;
  const night = hour < 6 || hour >= 21;

  return (
    <div className="inline-flex flex-col gap-1 rounded-2xl border-2 border-ink bg-paper px-4 py-3 shadow-[4px_4px_0_0_var(--color-ink)]">
      <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest">
        {night ? (
          <Moon className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Sun className="h-4 w-4" aria-hidden="true" />
        )}
        <span>Hyderabad {clock.format(now)}</span>
      </p>
      <p className="text-sm">{offsetText()}</p>
    </div>
  );
}