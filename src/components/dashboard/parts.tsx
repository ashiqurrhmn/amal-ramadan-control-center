import * as React from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Small building blocks of the Amal Admin look. They are examples of the
 * patterns in the reference screens. Use them as they are, or copy and adapt.
 */

/** KPI card: small upper-case label, big serif number, change line, note. */
export function StatCard({
  label,
  period,
  value,
  delta,
  note,
  className,
  children,
}: {
  label: string;
  period?: string;
  value: React.ReactNode;
  delta?: React.ReactNode;
  note?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-xl border bg-card p-5 shadow-sm", className)}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-body text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </h3>
        {period ? <span className="text-xs text-muted-foreground">{period}</span> : null}
      </div>
      <p className="mt-2 font-display text-4xl leading-none">{value}</p>
      {delta ? <div className="mt-2 text-sm">{delta}</div> : null}
      {note ? <p className="mt-3 text-xs text-muted-foreground">{note}</p> : null}
      {children}
    </section>
  );
}

/**
 * Change against the previous period. The arrow and the sign are visible, so
 * the meaning never depends on color alone. `goodWhen` says which direction is good.
 */
export function Delta({
  value,
  suffix = "",
  goodWhen = "up",
}: {
  value: number;
  suffix?: string;
  goodWhen?: "up" | "down";
}) {
  if (value === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Minus className="size-3.5" aria-hidden /> no change
      </span>
    );
  }
  const up = value > 0;
  const good = (up && goodWhen === "up") || (!up && goodWhen === "down");
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={cn("inline-flex items-center gap-1", good ? "text-good" : "text-bad")}>
      <Icon className="size-3.5" aria-hidden />
      <span>
        {up ? "+" : "\u2212"}
        {Math.abs(value).toLocaleString("en-US")}
        {suffix}
      </span>
      <span className="sr-only">{good ? " (better)" : " (worse)"}</span>
    </span>
  );
}

/** Orange-outlined tag that marks every page that shows sample data. */
export function SampleDataBadge() {
  return (
    <span className="inline-flex items-center rounded-full border border-gold bg-gold-soft px-2 py-0.5 text-xs text-gold-deep">
      Sample data
    </span>
  );
}

/** Outlined status pill: always a word, plus a tone. */
export function StatusPill({
  tone,
  children,
}: {
  tone: "good" | "warn" | "bad" | "neutral";
  children: React.ReactNode;
}) {
  const tones = {
    good: "border-good/50 text-good",
    warn: "border-gold text-warn",
    bad: "border-bad/50 text-bad",
    neutral: "border-border text-muted-foreground",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Pill-shaped toggle group such as "7 days | 30 days | 12 months". */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (next: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-9 rounded-full px-4 text-sm transition-colors",
            o.value === value ? "bg-teal text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A labeled horizontal bar with the value written next to it. Share is 0..1. */
export function ShareBar({
  label,
  share,
  valueText,
  tone = "teal",
}: {
  label: string;
  share: number;
  valueText: string;
  tone?: "teal" | "gold" | "violet" | "coral";
}) {
  const fill = { teal: "bg-teal", gold: "bg-gold", violet: "bg-violet", coral: "bg-coral" }[tone];
  const pct = Math.max(0, Math.min(1, share)) * 100;
  return (
    <div className="grid grid-cols-[minmax(6rem,9rem)_1fr_auto] items-center gap-3 text-sm">
      <span className="truncate">{label}</span>
      <div className="h-2 rounded-full bg-muted" role="presentation">
        <div className={cn("h-2 rounded-full", fill)} style={{ width: `${pct}%` }} />
      </div>
      <span className="tabular-nums text-muted-foreground">{valueText}</span>
    </div>
  );
}

/** Section heading with a small caption, as used between card groups. */
export function SectionHeading({ title, caption }: { title: string; caption?: string }) {
  return (
    <div className="mb-3 mt-8 flex flex-wrap items-baseline gap-x-3">
      <h2 className="font-display text-xl">{title}</h2>
      {caption ? <span className="text-sm text-muted-foreground">{caption}</span> : null}
    </div>
  );
}
