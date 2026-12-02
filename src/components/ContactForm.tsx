import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CONTACT_TOPICS, SITE } from "../content/site";
import Roll from "./Roll";

type Status = "idle" | "sending" | "sent" | "error";
type Mode = "endpoint" | "mailto";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX = 800;

const fieldClass =
  "w-full rounded-xl border-2 border-paper/40 bg-transparent px-3 py-2 text-sm text-paper placeholder:text-paper/40 focus:border-signal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal";
const labelClass =
  "mb-1 block font-mono text-[10px] uppercase tracking-widest text-paper/70";
const ctaClass = "btn btn-primary btn-on-dark";
const ghostClass = "btn btn-ghost btn-on-dark";

export default function ContactForm() {
  const reduce = !!useReducedMotion();
  const [status, setStatus] = useState<Status>("idle");
  const [mode, setMode] = useState<Mode>("endpoint");
  const [error, setError] = useState("");
  const [topic, setTopic] = useState("");
  const [len, setLen] = useState(0);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);

    // Honeypot: real people never see this field. Pretend it worked, send nothing.
    if (String(data.get("company") ?? "").trim() !== "") {
      setMode("endpoint");
      setStatus("sent");
      return;
    }

    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();

    if (!name || !EMAIL_RE.test(email) || message.length < 10) {
      setError("Please add your name, a valid email and a message of at least 10 characters.");
      setStatus("error");
      return;
    }

    const reset = () => {
      form.reset();
      setTopic("");
      setLen(0);
    };

    if (SITE.formEndpoint) {
      setStatus("sending");
      setError("");
      try {
        const res = await fetch(SITE.formEndpoint, {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, message, topic }),
        });
        if (!res.ok) throw new Error(String(res.status));
        reset();
        setMode("endpoint");
        setStatus("sent");
      } catch {
        setError("That didn't go through. Try again, or use the Email channel.");
        setStatus("error");
      }
      return;
    }

    // No endpoint configured: hand the message to the visitor's email app.
    const subject = `${topic ? `${topic}: ` : ""}Portfolio message from ${name}`;
    const body = `${message}\n\n${name} (${email})`;
    window.location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;
    reset();
    setMode("mailto");
    setError("");
    setStatus("sent");
  };

  if (status === "sent") {
    return (
      <div
        role="status"
        className="relative flex flex-1 flex-col items-start justify-center gap-4 overflow-hidden"
      >
        {!reduce && (
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 48 48"
            className="pointer-events-none absolute left-0 top-1/2 h-12 w-12"
            initial={{ x: -20, y: 40, opacity: 0, rotate: -8 }}
            animate={{
              x: [-20, 140, 460],
              y: [40, -10, -140],
              opacity: [0, 1, 0],
              rotate: [-8, -14, -20],
            }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
          >
            <path
              d="M4 24 L44 6 L30 42 L22 28 Z"
              fill="var(--color-paper)"
              stroke="var(--color-ink)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M22 28 L44 6" stroke="var(--color-ink)" strokeWidth="2" fill="none" />
          </motion.svg>
        )}

        <motion.p
          className="relative font-display text-3xl font-extrabold leading-tight md:text-4xl"
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.6, rotate: -6 }}
          animate={{ opacity: 1, scale: 1, rotate: reduce ? 0 : -2 }}
          transition={
            reduce
              ? { duration: 0.3 }
              : { type: "spring", stiffness: 260, damping: 14, delay: 0.9 }
          }
        >
          {mode === "endpoint" ? "Message sent." : "Almost there."}
        </motion.p>
        <p className="max-w-md text-sm md:text-base">
          {mode === "endpoint"
            ? "Thanks for reaching out. I'll reply soon."
            : `Your email app should have opened with the message ready. If it didn't, write to ${SITE.email}.`}
        </p>
        <button type="button" onClick={() => setStatus("idle")} className={ghostClass}>
          Write another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Honeypot, hidden from people and assistive tech */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {CONTACT_TOPICS.length > 0 && (
        <div role="group" aria-label="What is this about?" className="flex flex-wrap gap-2">
          {CONTACT_TOPICS.map((t) => {
            const on = topic === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => setTopic(on ? "" : t)}
                className={`rounded-full border-2 px-3 py-1 font-mono text-[10px] uppercase tracking-widest transition-[transform,background-color,color] duration-300 hover:-translate-y-0.5 ${
                  on
                    ? "border-signal bg-signal text-ink"
                    : "border-paper/40 text-paper hover:border-paper"
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label htmlFor="cf-name" className={labelClass}>
            Name
          </label>
          <input
            id="cf-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            placeholder="Your name"
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="cf-email" className={labelClass}>
            Email
          </label>
          <input
            id="cf-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-end justify-between">
          <label htmlFor="cf-message" className={labelClass}>
            Message
          </label>
          <span
            aria-hidden="true"
            className={`mb-1 font-mono text-[10px] tracking-widest ${
              len > MAX - 60 ? "text-signal" : "text-paper/60"
            }`}
          >
            {len}/{MAX}
          </span>
        </div>
        <textarea
          id="cf-message"
          name="message"
          required
          minLength={10}
          maxLength={MAX}
          rows={4}
          placeholder="What are you working on?"
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setLen(e.target.value.length)}
          className={`${fieldClass} min-h-[5.5rem] flex-1 resize-none`}
        />
      </div>

      {status === "error" && (
        <p role="alert" className="text-sm text-signal">
          {error}
        </p>
      )}

      <div>
        <button type="submit" disabled={status === "sending"} className={ctaClass}>
          <Roll>{status === "sending" ? "Sending…" : "Send message"}</Roll>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </form>
  );
}