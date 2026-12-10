// Small pieces shared by the dashboards: the scroll region props and the row preview cap.

// Props for a box that scrolls sideways. It must be reachable by keyboard and named (WCAG 2.1.1,
// axe scrollable-region-focusable). A spread keeps the lint rule about tabindex on non interactive
// elements quiet: this box is a scroll region, so the tabindex is the point.
export function scrollRegion(label: string) {
  return { tabIndex: 0, role: "region", "aria-label": label } as const;
}
export const SCROLL_REGION = scrollRegion("Table, scrolls sideways");

// Long tables show the first rows, and a button shows all of them up to a cap.
export const PREVIEW_ROWS = 25;
const SHOW_ALL_CAP = 1000;

export function visibleRows<T>(rows: readonly T[], showAll: boolean): readonly T[] {
  return rows.slice(0, showAll ? SHOW_ALL_CAP : PREVIEW_ROWS);
}
