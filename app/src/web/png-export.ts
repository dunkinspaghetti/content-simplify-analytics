// PNG export (D-54): the charts on screen, saved as one picture. Each chart is an SVG drawn by
// Charts.tsx (hand drawn) or by ECharts (dashboard/Chart.tsx). A drawing that is turned into an image loses the page stylesheet, so the computed
// style of every part is written into a copy first. Then the copies are drawn on one canvas.
// ponytail: system fonts only (an SVG image cannot load the page fonts), fine for bar charts.

import { saveBlob } from "./file-input.ts";

const SCALE = 2;
const PAD = 24;
const GAP = 24;
const TITLE_SIZE = 18;
const STYLE_PROPS = [
  "fill",
  "stroke",
  "stroke-width",
  "font-family",
  "font-size",
  "font-weight",
  "text-anchor",
  "opacity",
] as const;

function inlineStyles(source: Element, copy: Element) {
  const computed = getComputedStyle(source);
  const style = STYLE_PROPS.map((p) => `${p}:${computed.getPropertyValue(p)}`).join(";");
  copy.setAttribute("style", style);
  for (let i = 0; i < source.children.length; i++) {
    const child = source.children[i];
    const childCopy = copy.children[i];
    if (child && childCopy) inlineStyles(child, childCopy);
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("A chart could not be turned into a picture."));
    image.src = url;
  });
}

// The hand drawn charts carry a viewBox. ECharts draws with a width and a height and no viewBox.
function svgSize(svg: SVGSVGElement): { width: number; height: number } {
  const box = svg.viewBox.baseVal;
  if (box.width > 0 && box.height > 0) return { width: box.width, height: box.height };
  return { width: svg.width.baseVal.value, height: svg.height.baseVal.value };
}

async function chartImage(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  inlineStyles(svg, copy);
  const { width, height } = svgSize(svg);
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("viewBox", `0 0 ${width} ${height}`);
  copy.setAttribute("width", String(width * SCALE));
  copy.setAttribute("height", String(height * SCALE));
  const text = new XMLSerializer().serializeToString(copy);
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`);
}

function chartTitle(figure: Element): string {
  const title = figure.querySelector("[data-chart-title]")?.textContent?.trim();
  return title ?? figure.querySelector("figcaption")?.firstChild?.textContent?.trim() ?? "Chart";
}

// Saves every chart inside root as one PNG. Returns false when there is no chart to save.
export async function saveChartsPng(root: ParentNode, fileName: string): Promise<boolean> {
  const figures = [...root.querySelectorAll("figure.chart, figure[data-chart]")].filter((f) => {
    const svg = f.querySelector("svg");
    return svg !== null && svgSize(svg).height > 0;
  });
  if (figures.length === 0) return false;
  const parts = await Promise.all(
    figures.map(async (figure) => ({
      title: chartTitle(figure),
      image: await chartImage(figure.querySelector("svg") as SVGSVGElement),
    })),
  );
  const width = Math.max(...parts.map((p) => p.image.width)) + PAD * 2 * SCALE;
  const height =
    parts.reduce((sum, p) => sum + p.image.height + (TITLE_SIZE + GAP) * SCALE, 0) +
    PAD * 2 * SCALE;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#191c1c";
  ctx.font = `700 ${TITLE_SIZE * SCALE}px system-ui, "Segoe UI", Roboto, sans-serif`;
  ctx.textBaseline = "top";
  let y = PAD * SCALE;
  for (const part of parts) {
    ctx.fillText(part.title, PAD * SCALE, y);
    y += (TITLE_SIZE + 8) * SCALE;
    ctx.drawImage(part.image, PAD * SCALE, y);
    y += part.image.height + (GAP - 8) * SCALE;
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return false;
  saveBlob(fileName, blob);
  return true;
}
