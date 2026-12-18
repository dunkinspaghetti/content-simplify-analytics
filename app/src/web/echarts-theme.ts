// ECharts theme from app/design.md (Charts). Hex values must be frontmatter colours: npm run design checks.

export const SERIES = ["#008c7e", "#c08a2e", "#3568b8", "#b4553a", "#8b5c9e", "#5f8a2a"] as const;
export const SEQ = ["#e4efe9", "#b9d1bd", "#7f9f79", "#4f7a5e", "#1f4b38", "#122e22"] as const;
export const INK = "#181c19";
export const INK_2 = "#525853";
export const MUTED = "#686f69";
export const EDGE = "#cfc8ba";
export const GRID = "#ece8df";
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
  axisLine: { lineStyle: { color: EDGE } },
  axisTick: { show: false },
  axisLabel: {
    ...axisLabel,
    color: INK_2,
    fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
  },
  splitLine: { show: false },
};

export const csTheme = {
  color: [...SERIES],
  backgroundColor: "transparent",
  textStyle: { fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif', color: INK },
  categoryAxis,
  valueAxis,
  bar: { barMaxWidth: 28, itemStyle: { borderRadius: 4 } },
  line: { lineStyle: { width: 2 }, symbolSize: 8 },
  legend: {
    textStyle: { color: INK_2, fontSize: 12 },
    itemWidth: 10,
    itemHeight: 10,
    icon: "rect",
  },
  tooltip: {
    backgroundColor: CARD,
    borderColor: EDGE,
    borderWidth: 1,
    borderRadius: 12,
    padding: [10, 14],
    textStyle: { color: INK, fontSize: 13, fontFamily: NUM_FONT },
    extraCssText: "box-shadow:var(--shadow-card);border-radius:12px;",
  },
};
