// Deterministic synthetic fixtures for all five engines (Stage 01).
// Headers match the manual-entry columns of each engine's raw tab in the Founder GS script.
// Run with `npm run fixtures`. Output is byte-identical on every run (seeded PRNG, no clock).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

type Cell = string | number;
type Row = Cell[];
type Rng = () => number;

// mulberry32, small seeded PRNG.
function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const int = (r: Rng, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, items: readonly T[]): T => items[int(r, 0, items.length - 1)] as T;
const money = (r: Rng, lo: number, hi: number): number =>
  Math.round((lo + r() * (hi - lo)) * 100) / 100;

function csvCell(c: Cell): string {
  const s = String(c);
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function toCsv(header: readonly string[], rows: Row[]): string {
  return `${[header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n")}\n`;
}

const pad = (n: number): string => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Day offset from 2024-01-01 to an AD date. Days are capped at 28 so every month is valid.
function adDate(offset: number): { y: number; m: number; d: number } {
  const monthIndex = Math.floor(offset / 28);
  return { y: 2024 + Math.floor(monthIndex / 12), m: (monthIndex % 12) + 1, d: (offset % 28) + 1 };
}
const isoDate = (offset: number): string => {
  const { y, m, d } = adDate(offset);
  return `${y}-${pad(m)}-${pad(d)}`;
};
// Messy datasets cycle through mixed formats.
function mixedDate(offset: number, style: number): string {
  const { y, m, d } = adDate(offset);
  switch (style % 4) {
    case 0:
      return `${y}-${pad(m)}-${pad(d)}`;
    case 1:
      return `${pad(d)}/${pad(m)}/${y}`;
    case 2:
      return `${d} ${MONTHS[m - 1]} ${y}`;
    default:
      return `${y}/${pad(m)}/${pad(d)}`;
  }
}

const CHANNELS = [
  "Facebook Ads",
  "Instagram",
  "Google Search",
  "TikTok",
  "Email",
  "Daraz Sponsored",
];
// Six of the ten options in the AARRR-RARRA Founder script's CHANNEL_OPTIONS dropdown (D-62).
const AARRR_CHANNELS = [
  "Paid Social",
  "Paid Search",
  "Organic Search",
  "Email",
  "Referral / Viral",
  "Direct / Brand",
];
const CAMPAIGNS = [
  "Dashain Offer",
  "Tihar Sale",
  "New Year Push",
  "Brand Awareness",
  "Retargeting",
];
const FIRST = ["Sita", "Ram", "Gita", "Hari", "Maya", "Bikash", "Anita", "Suman", "Puja", "Rajan"];
const LAST = [
  "Shrestha",
  "Gurung",
  "Thapa",
  "Rai",
  "Tamang",
  "Sharma",
  "Karki",
  "Adhikari",
  "Magar",
];
const CITIES = ["Kathmandu", "Pokhara", "Lalitpur", "Biratnagar", "Bhaktapur", "Butwal", "Dharan"];

// A messy mutation applied to roughly one row in eight. Kinds cycle so every kind appears.
type Mess = "blank" | "text" | "zero" | "negative" | "space";
const MESS_KINDS: readonly Mess[] = ["blank", "text", "zero", "negative", "space"];
function messUp(cell: Cell, kind: Mess): Cell {
  switch (kind) {
    case "blank":
      return "";
    case "text":
      return "n/a";
    case "zero":
      return 0;
    case "negative":
      return typeof cell === "number" ? -Math.abs(cell) || -1 : cell;
    case "space":
      return ` ${cell} `;
  }
}

// Mutate numeric columns of some rows. `numericCols` are zero-based column indexes.
function messyRows(rows: Row[], numericCols: readonly number[], r: Rng): Row[] {
  let n = 0;
  return rows.map((row) => {
    if (r() > 0.125) return row;
    const kind = MESS_KINDS[n++ % MESS_KINDS.length] as Mess;
    const col = pick(r, numericCols);
    const out = row.slice();
    out[col] = messUp(out[col] as Cell, kind);
    return out;
  });
}

// Duplicate a few IDs by copying an earlier row's ID onto later rows.
function withDuplicateIds(rows: Row[], idCol: number, count: number, r: Rng): Row[] {
  const out = rows.map((row) => row.slice());
  for (let i = 0; i < count; i++) {
    const to = int(r, Math.floor(out.length / 2), out.length - 1);
    const from = int(r, 0, Math.floor(out.length / 2) - 1);
    (out[to] as Row)[idCol] = (out[from] as Row)[idCol] as Cell;
  }
  return out;
}

// ---- RACE ----
export const RACE_HEADER = [
  "Period",
  "Channel",
  "Campaign Name",
  "Reach\n(Impressions / Visits)",
  "% New\nAudience",
  "Ad Spend",
  "Interactions\n(Clicks / Engmts)",
  "Micro-\nConversions",
  "Macro-Conversions\n(Sales/Leads)",
  "Revenue",
  "Avg Order /\nDeal Value",
  "Repeat\nInteractions",
  "Community\nSize Growth",
  "NPS\nScore",
] as const;

function raceRows(r: Rng, count: number, dateStyle: boolean): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const offset = Math.floor(i / CHANNELS.length) * 7 + int(r, 0, 3);
    const reach = int(r, 5000, 90000);
    const clicks = Math.round(reach * (0.02 + r() * 0.05));
    const micro = Math.round(clicks * (0.08 + r() * 0.15));
    const macro = Math.round(micro * (0.1 + r() * 0.25));
    const aov = int(r, 800, 6000);
    rows.push([
      dateStyle ? mixedDate(offset, i) : isoDate(offset),
      CHANNELS[i % CHANNELS.length] as string,
      pick(r, CAMPAIGNS),
      reach,
      int(r, 20, 75),
      money(r, 4000, 60000),
      clicks,
      micro,
      macro,
      macro * aov,
      aov,
      Math.round(macro * (0.1 + r() * 0.4)),
      int(r, 10, 600),
      int(r, 20, 85),
    ]);
  }
  return rows;
}

// ---- RFM ----
export const RFM_HEADER = [
  "Customer ID",
  "Customer Name",
  "Last Purchase Date",
  "Total Purchases",
  "Total Revenue",
] as const;

function rfmRows(r: Rng, count: number, dateStyle: boolean): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const purchases = int(r, 1, 30);
    rows.push([
      `C${String(i + 1).padStart(4, "0")}`,
      `${pick(r, FIRST)} ${pick(r, LAST)}`,
      dateStyle ? mixedDate(int(r, 0, 600), i) : isoDate(int(r, 0, 600)),
      purchases,
      purchases * int(r, 600, 9000),
    ]);
  }
  return rows;
}

// ---- AIDA ----
export const AIDA_HEADER = [
  "Response ID",
  "Timestamp",
  "Collection Method",
  "Age Range",
  "Gender",
  "Location",
  "Customer Type",
  "Discovery Channel",
  "Prior Exposures",
  "First Notice Element",
  "Findability\n(1–5)",
  "Pre-Engagement Awareness",
  "Trusted Mention",
  "Post-Discovery Action",
  "Content Engagement\n(1–5)",
  "Interest Retention Factors",
  "Benefit Comm\n(1–5)",
  "Opt-in Actions",
  "Compared Competitors",
  "Product Fit\n(1–5)",
  "Primary Purchase Driver",
  "Price Influence\n(1–5)",
  "Emotional Connection\n(1–5)",
  "Action Taken",
  "Purchase Ease\n(1–5)",
  "Friction Point",
  "Decision Timeline",
  "Conversion Trigger",
  "Would Recommend",
  "Overall Satisfaction\n(1–5)",
  "Open: Awareness",
  "Open: Interest",
  "Open: Desire",
  "Open: Action",
] as const;
// Zero-based numeric (1 to 5) columns of the AIDA header.
const AIDA_SCALE_COLS = [10, 14, 16, 19, 21, 22, 24, 29] as const;

function aidaRows(r: Rng, count: number, dateStyle: boolean): Row[] {
  const yesNo = ["Yes", "No"] as const;
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const s = () => int(r, 1, 5);
    rows.push([
      `RES-${String(i + 1).padStart(4, "0")}`,
      dateStyle ? mixedDate(int(r, 0, 300), i) : isoDate(int(r, 0, 300)),
      pick(r, ["Google Forms", "Manual Entry", "CSV Import"]),
      pick(r, ["Under 18", "18-24", "25-34", "35-44", "45-54", "55+"]),
      pick(r, ["Male", "Female", "Non-binary", "Prefer not to say"]),
      pick(r, CITIES),
      pick(r, ["First-time", "Returning (2-3x)", "Loyal (4+)"]),
      pick(r, [
        "Social Media",
        "Search Engine",
        "Word of Mouth",
        "Advertisement",
        "Email / Newsletter",
        "Event / Fair",
        "Other",
      ]),
      pick(r, ["First time", "2-3 times", "4-6 times", "7+ times"]),
      pick(r, [
        "Product / Service",
        "Price or Offer",
        "Visual Design",
        "Recommendation",
        "Brand Name",
        "Unsure",
      ]),
      s(),
      pick(r, [
        "No idea what you sold",
        "Vague idea",
        "Knew product/service category",
        "Knew specifics",
      ]),
      pick(r, yesNo),
      pick(r, [
        "Visited website / social media",
        "Searched for reviews online",
        "Asked someone I know",
        "Visited physical store",
        "Did nothing / came back later",
        "Other",
      ]),
      s(),
      pick(r, ["Customer reviews", "Clear explanation", "Competitive pricing", "Photos/videos"]),
      s(),
      pick(r, [
        "Email / Newsletter",
        "SMS/WhatsApp notifications",
        "Loyalty / rewards program",
        "None of the above",
      ]),
      pick(r, yesNo),
      s(),
      pick(r, [
        "Solved a specific problem",
        "Price was right",
        "Trust / reviews",
        "Superior quality",
        "Promotion / deal",
        "Other",
      ]),
      s(),
      s(),
      pick(r, [
        "Made a purchase",
        "Booked appointment / consultation",
        "Submitted inquiry / quote request",
        "No action yet",
        "Other",
      ]),
      s(),
      pick(r, [
        "None, process was smooth",
        "Price higher than expected",
        "Not enough information",
        "Delivery / availability issue",
        "Other",
      ]),
      pick(r, ["Same day", "2-3 days", "1 week", "2-4 weeks", "More than a month"]),
      pick(r, [
        "Limited-time discount / sale",
        "Urgent need",
        "Positive review read",
        "Just decided",
        "Other",
      ]),
      pick(r, yesNo),
      s(),
      "Saw it on social media.",
      "Wanted to compare options.",
      "Reviews helped me decide.",
      i % 3 === 0 ? "Clearer pricing would help." : "",
    ]);
  }
  return rows;
}

// ---- CLV-NPS ----
export const CLV_HEADER = [
  "Customer Segment",
  "Avg Order Value (AOV)",
  "Purchase Frequency /yr",
  "Customer Lifespan (yrs)",
  "Gross Margin %",
  "CAC (Acquisition Cost)",
] as const;
// Only the manual-entry columns of the NPS tab (A, B, C and G). D to F are formulas in the sheet.
export const NPS_HEADER = [
  "Response Date",
  "Customer Segment",
  "NPS Score (0–10)",
  "Verbatim Feedback",
] as const;

// The CLV-NPS sheet's Customer Segment dropdown (SEGMENT_OPTIONS in the Founder script) has three values only (D-62).
const CLV_SEGMENTS = ["High Value", "Mid Value", "Low Value"] as const;

function clvSegmentName(i: number): string {
  return CLV_SEGMENTS[i % CLV_SEGMENTS.length] as string;
}

function clvRows(r: Rng, count: number): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    rows.push([
      clvSegmentName(i),
      int(r, 500, 12000),
      money(r, 0.5, 14),
      money(r, 0.5, 8),
      int(r, 12, 65),
      int(r, 200, 5000),
    ]);
  }
  return rows;
}

const VERBATIMS = [
  "Fast delivery and friendly staff.",
  "Prices are a little high.",
  "Will recommend to my family.",
  "Packaging could be better.",
  "Good quality, will buy again.",
  "",
];

function npsRows(r: Rng, count: number, segments: readonly string[], dateStyle: boolean): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const roll = r();
    const score = roll < 0.45 ? int(r, 9, 10) : roll < 0.75 ? int(r, 7, 8) : int(r, 0, 6);
    rows.push([
      dateStyle ? mixedDate(int(r, 0, 300), i) : isoDate(int(r, 0, 300)),
      pick(r, segments),
      score,
      pick(r, VERBATIMS),
    ]);
  }
  return rows;
}

// ---- AARRR-RARRA ----
export const AARRR_HEADER = [
  "Cohort Period",
  "Acquisition Channel",
  "New Visitors / Installs",
  "Activated Users",
  "Retained Users (D30)",
  "Referrals Sent",
  "Referral Conversions",
  "Paying Users",
  "Revenue",
  "Churned Users",
  "Notes",
] as const;

function aarrrRows(r: Rng, count: number, dateStyle: boolean): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const offset = Math.floor(i / AARRR_CHANNELS.length) * 7;
    const visitors = int(r, 300, 12000);
    const activated = Math.round(visitors * (0.2 + r() * 0.5));
    const retained = Math.round(activated * (0.15 + r() * 0.5));
    const sent = Math.round(retained * (0.05 + r() * 0.5));
    const converted = Math.round(sent * (0.05 + r() * 0.4));
    const paying = Math.round(retained * (0.1 + r() * 0.5));
    rows.push([
      dateStyle ? mixedDate(offset, i) : isoDate(offset),
      AARRR_CHANNELS[i % AARRR_CHANNELS.length] as string,
      visitors,
      activated,
      retained,
      sent,
      converted,
      paying,
      paying * int(r, 400, 4000),
      Math.round(activated * (0.05 + r() * 0.25)),
      i % 10 === 0 ? "Festival week" : "",
    ]);
  }
  return rows;
}

// ---- Assembly ----
export interface FixtureFile {
  path: string;
  content: string;
}

export function buildFixtures(): FixtureFile[] {
  const files: FixtureFile[] = [];
  const add = (path: string, header: readonly string[], rows: Row[]) =>
    files.push({ path, content: toCsv(header, rows) });
  const golden = (engine: string, dataset: string, file = "input.csv") =>
    `golden/${engine}/${dataset}/${file}`;

  // RACE sample stays as the original sample data and is not generated.
  add(golden("race", "normal"), RACE_HEADER, raceRows(makeRng(101), 240, false));
  {
    const r = makeRng(102);
    const base = raceRows(r, 180, true);
    add(golden("race", "messy"), RACE_HEADER, messyRows(base, [3, 4, 5, 6, 7, 8, 9], r));
  }

  add(golden("rfm", "normal"), RFM_HEADER, rfmRows(makeRng(201), 200, false));
  {
    const r = makeRng(202);
    const base = withDuplicateIds(rfmRows(r, 160, true), 0, 6, r);
    add(golden("rfm", "messy"), RFM_HEADER, messyRows(base, [3, 4], r));
  }

  add(golden("aida", "normal"), AIDA_HEADER, aidaRows(makeRng(301), 150, false));
  {
    const r = makeRng(302);
    const base = withDuplicateIds(aidaRows(r, 120, true), 0, 4, r);
    add(golden("aida", "messy"), AIDA_HEADER, messyRows(base, AIDA_SCALE_COLS, r));
  }

  {
    const r = makeRng(401);
    const clv = clvRows(r, 100);
    add(golden("clv-nps", "normal"), CLV_HEADER, clv);
    const segs = clv.map((row) => String(row[0]));
    add(golden("clv-nps", "normal", "nps-input.csv"), NPS_HEADER, npsRows(r, 300, segs, false));
  }
  {
    const r = makeRng(402);
    const clv = clvRows(r, 100);
    add(golden("clv-nps", "messy"), CLV_HEADER, messyRows(clv, [1, 2, 3, 4, 5], r));
    const segs = clv.map((row) => String(row[0]));
    add(
      golden("clv-nps", "messy", "nps-input.csv"),
      NPS_HEADER,
      messyRows(npsRows(r, 200, segs, true), [2], r),
    );
  }

  add(golden("aarrr-rarra", "normal"), AARRR_HEADER, aarrrRows(makeRng(501), 180, false));
  {
    const r = makeRng(502);
    const base = aarrrRows(r, 150, true);
    add(golden("aarrr-rarra", "messy"), AARRR_HEADER, messyRows(base, [2, 3, 4, 5, 6, 7, 8, 9], r));
  }

  // Boundary files for TS-only tests.
  files.push({ path: "fixtures/empty.csv", content: "" });
  const headers: [string, readonly string[]][] = [
    ["race", RACE_HEADER],
    ["rfm", RFM_HEADER],
    ["aida", AIDA_HEADER],
    ["clv", CLV_HEADER],
    ["nps", NPS_HEADER],
    ["aarrr-rarra", AARRR_HEADER],
  ];
  for (const [name, header] of headers) {
    add(`fixtures/${name}-header-only.csv`, header, []);
  }
  add("fixtures/race-1500-rows.csv", RACE_HEADER, raceRows(makeRng(103), 1500, false));
  return files;
}

// Write all fixtures under outRoot (app/tests for the committed copy).
export function writeFixtures(outRoot: string): string[] {
  const written: string[] = [];
  for (const f of buildFixtures()) {
    const full = join(outRoot, f.path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, f.content);
    written.push(f.path);
  }
  return written;
}

const invokedDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const testsDir = fileURLToPath(new URL("../tests", import.meta.url));
  const written = writeFixtures(testsDir);
  console.log(`Wrote ${written.length} fixture files under tests/`);
}
