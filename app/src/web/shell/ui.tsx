// The design.md components the shell uses, built once on the tokens in theme.css.

import type { ReactNode } from "react";

export function Label({
  children,
  as: Tag = "p",
}: {
  children: ReactNode;
  as?: "p" | "span" | "h3";
}) {
  return <Tag className="font-head text-label font-semibold text-muted">{children}</Tag>;
}

type ButtonKind = "primary" | "secondary" | "text";
const BUTTON: Record<ButtonKind, string> = {
  primary: "h-10 rounded-full px-5 bg-primary text-card transition-colors hover:bg-primary-strong",
  secondary:
    "h-10 rounded-full px-5 border border-ink text-ink transition-colors hover:bg-ink hover:text-card",
  text: "h-10 text-secondary hover:underline underline-offset-4",
};

export function LinkButton({
  kind = "primary",
  href,
  newTab = false,
  onClick,
  children,
}: {
  kind?: ButtonKind;
  href: string;
  // Opens another site in a new tab, so the person keeps their results here.
  newTab?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <a
      className={`${BUTTON[kind]} inline-flex items-center font-head text-small font-semibold`}
      href={href}
      onClick={onClick}
      {...(newTab && { target: "_blank", rel: "noopener noreferrer" })}
    >
      {children}
    </a>
  );
}

export function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-card border border-hairline bg-card shadow-card p-6 ${className}`}>
      {title && (
        <div className="mb-4">
          <Label as="h3">{title}</Label>
        </div>
      )}
      {children}
    </section>
  );
}

const NOTICE: Record<"info" | "watch" | "act", string> = {
  info: "border-secondary",
  watch: "border-watch-solid",
  act: "border-act-solid",
};

export function Notice({
  kind = "info",
  title,
  children,
}: {
  kind?: "info" | "watch" | "act";
  title: string;
  children: ReactNode;
}) {
  return (
    <aside className={`rounded-md border-l-4 ${NOTICE[kind]} bg-sunken px-4 py-3`}>
      <Label>{title}</Label>
      <div className="mt-1.5 text-small text-ink-2">{children}</div>
    </aside>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="flex rounded-full border border-ink">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={o === value}
          onClick={() => onChange(o)}
          className={`h-8 px-4 font-head text-label font-semibold cursor-pointer transition-colors first-of-type:rounded-l-full last-of-type:rounded-r-full ${
            o === value ? "bg-ink text-card" : "text-ink hover:bg-sunken"
          }`}
        >
          {o}
        </button>
      ))}
    </fieldset>
  );
}

export type Word = "Good" | "Watch" | "Act";

const BAND_CLASS: Record<Word, [string, string]> = {
  Good: ["bg-good-bg text-good-fg", "bg-good-solid"],
  Watch: ["bg-watch-bg text-watch-fg", "bg-watch-solid"],
  Act: ["bg-act-bg text-act-fg", "bg-act-solid"],
};

// The word and a small square of the band colour. The word carries the meaning, never colour alone.
export function BandTag({ word }: { word: Word }) {
  const [box, dot] = BAND_CLASS[word];
  return (
    <span
      className={`${box} inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-head text-label font-semibold`}
    >
      <span aria-hidden="true" className={`${dot} size-2 rounded-full`} />
      {word}
    </span>
  );
}

export function Button({
  kind = "primary",
  onClick,
  disabled = false,
  children,
}: {
  kind?: ButtonKind;
  onClick?: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`${BUTTON[kind]} inline-flex items-center font-head text-small font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function Kpi({
  label,
  value,
  meaning,
  band,
  hero = false,
}: {
  label: string;
  value: string;
  meaning: string;
  band?: Word | undefined;
  hero?: boolean;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-hairline bg-card shadow-card p-6">
      <Label as="h3">{label}</Label>
      <p
        className={
          hero ? "font-title text-kpi-hero font-semibold" : "font-head text-kpi font-semibold"
        }
      >
        {value}
      </p>
      <p className="text-small text-ink-2">{meaning}</p>
      {band && (
        <div>
          <BandTag word={band} />
        </div>
      )}
    </section>
  );
}

export function Check() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4"
      fill="none"
      stroke="currentColor"
    >
      <path d="M3 8.5l3 3 7-7" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

// Table cell classes shared by the flow pages.
export const TH = "px-3 py-2 text-left font-head text-label font-semibold text-muted";
export const TD = "border-b border-hairline px-3 py-2";
