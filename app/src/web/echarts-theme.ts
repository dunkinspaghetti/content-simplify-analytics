// ECharts theme from app/design.md (Charts). Hex values must be frontmatter colours: npm run design checks.

export const SERIES = ["#008c7e", "#c08a2e", "#3568b8", "#b4553a", "#8b5c9e", "#5f8a2a"] as const;
export const SEQ = ["#d4ece8", "#9fd0c7", "#5faea2", "#2f8a7e", "#285c57", "#133f3a"] as const;
export const INK = "#191c1c";
export const INK_2 = "#404847";
export const MUTED = "#68716f";
export const HAIRLINE = "#bfc8c6";
export const GRID = "#e1e3e1";
export const CARD = "#ffffff";

const NUM_FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const axisLabel = { color: MUTED, fontSize: 12, fontFamily: NUM_FONT };

const valueAxis = {
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel,
  splitLine: { lineStyle: { color: GRID, width: 1 } },
};
const categoryAxis = {
  axisLine: { lineStyle: { color: HAIRLINE } },
  axisTick: { show: false },
  axisLabel: { ...axisLabel, color: INK_2, fontFamily: "Metrophobic, system-ui, sans-serif" },
  splitLine: { show: false },
};

export const csTheme = {
  color: [...SERIES],
  backgroundColor: "transparent",
  textStyle: { fontFamily: "Metrophobic, system-ui, sans-serif", color: INK },
  categoryAxis,
  valueAxis,
  bar: { barMaxWidth: 28, itemStyle: { borderRadius: 0 } },
  line: { lineStyle: { width: 2 }, symbolSize: 8 },
  legend: {
    textStyle: { color: INK_2, fontSize: 12 },
    itemWidth: 10,
    itemHeight: 10,
    icon: "rect",
  },
  tooltip: {
    backgroundColor: CARD,
    borderColor: HAIRLINE,
    borderWidth: 1,
    borderRadius: 0,
    padding: [8, 12],
    textStyle: { color: INK, fontSize: 13, fontFamily: NUM_FONT },
    extraCssText: "box-shadow:none;border-radius:0;",
  },
};
