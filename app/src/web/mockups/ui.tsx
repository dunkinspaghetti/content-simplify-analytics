// The design.md component list, built once for the mockups. Wave 04.1 moves the keepers into the app.
import type { ReactNode } from "react";

export { BandTag, Card, Check, Kpi, Label, Notice, Segmented } from "../shell/ui.tsx";

type ButtonKind = "primary" | "secondary" | "text";
const BUTTON: Record<ButtonKind, string> = {
  primary: "h-9 px-4 bg-primary text-card hover:bg-primary-strong",
  secondary: "h-9 px-4 border border-ink text-ink hover:bg-ink hover:text-card",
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
