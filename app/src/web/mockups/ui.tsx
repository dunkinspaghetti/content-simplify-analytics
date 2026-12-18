// The design.md component list, built once for the mockups. Wave 04.1 moves the keepers into the app.
import type { ReactNode } from "react";

export { BandTag, Card, Check, Kpi, Label, Notice, Segmented } from "../shell/ui.tsx";

type ButtonKind = "primary" | "secondary" | "text";
const BUTTON: Record<ButtonKind, string> = {
  primary: "h-10 rounded-full px-5 bg-primary text-card transition-colors hover:bg-primary-strong",
  secondary:
    "h-10 rounded-full px-5 border border-ink text-ink transition-colors hover:bg-ink hover:text-card",
  text: "h-9 text-secondary hover:underline underline-offset-4",
};

export function Button({
  kind = "primary",
  href,
  onClick,
  children,
}: {
  kind?: ButtonKind;
  href?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const cls = `${BUTTON[kind]} inline-flex items-center font-head text-small font-semibold cursor-pointer`;
  return href ? (
    <a className={cls} href={href}>
      {children}
    </a>
  ) : (
    <button type="button" className={cls} onClick={onClick}>
      {children}
    </button>
  );
}
