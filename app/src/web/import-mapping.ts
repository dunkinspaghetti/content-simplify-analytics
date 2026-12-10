// Bring your own data (Stage 07b). Pure functions that turn any text table into the table the run
// path expects: find the header row, match the file's columns to the analysis columns, describe how
// dates were read, and spot percent columns that hold fractions. Nothing here stores anything and
// nothing here touches the engines' maths. The output uses the template labels as headers, so
// rowsFromTable (run-table.ts) and the handler stay as they were.

import { dayNumberToIso, parseDateCell } from "../engines/shared/dates.ts";
import { mapClvHeaders } from "./clv-headers.ts";
import { type ColumnDef, columnsFor, type EngineChoice } from "./columns.ts";
import { mapHeaders, normaliseHeader } from "./headers.ts";
import { mapRfmHeaders } from "./rfm-headers.ts";

// How many leading rows are searched for the header, and how many are shown to the user.
export const HEADER_SEARCH_ROWS = 10;
export const HEADER_PREVIEW_ROWS = 5;
export const SAMPLE_COUNT = 3;

// Other names people use for each column, written the way normaliseHeader writes them (lower
// case, words separated by one space). The built in header patterns run first, these only fill the
// columns that are still unmatched, and they must match the whole header, so "total visits" is
// never read as "total". The wording is the session's draft (D-40).
const CLV_ID = [
  "cust id",
  "cust no",
  "customer no",
  "customer number",
  "customer code",
  "client number",
  "client code",
  "account id",
  "member id",
  "user id",
];

const CLV_SYNONYMS: Record<string, readonly string[]> = {
  customerId: CLV_ID,
  segment: ["customer type", "customer group", "customer class", "group", "value group"],
  aov: [
    "average order",
    "avg order",
    "average order size",
    "average basket",
    "avg basket",
    "order value",
    "average sale",
    "avg sale",
  ],
  frequency: [
    "orders a year",
    "orders per year",
    "times per year",
    "purchases a year",
    "yearly orders",
    "annual orders",
    "visits per year",
    "orders",
  ],
  lifespan: [
    "years as customer",
    "customer years",
    "years active",
    "customer age",
    "lifetime years",
    "tenure",
    "years",
  ],
  margin: [
    "profit margin",
    "margin percent",
    "margin pct",
    "profit percent",
    "gross profit margin",
    "gross margin percent",
    "gross profit",
  ],
  cac: [
    "cost to acquire",
    "customer acquisition cost",
    "acquisition spend",
    "cost per customer",
    "cost per lead",
    "acquisition",
  ],
};

const SURVEY_SYNONYMS: Record<string, readonly string[]> = {
  responseDate: ["date answered", "survey response date", "answered on", "submitted", "timestamp"],
  segment: ["customer type", "customer group", "customer class", "group"],
  score: [
    "recommend score",
    "recommendation score",
    "how likely to recommend",
    "likelihood",
    "rating",
    "nps",
    "net promoter score",
  ],
  verbatim: ["comments", "comment text", "reason", "why", "free text", "remarks", "open comment"],
  customerId: CLV_ID,
};

const SYNONYMS: Record<EngineChoice, Record<string, readonly string[]>> = {
  "clv-nps": CLV_SYNONYMS,
  "clv-survey": SURVEY_SYNONYMS,
  orders: {
    customerId: CLV_ID,
    orderDate: ["order day", "date ordered", "sale date", "invoice date", "transaction date"],
    amount: [
      "order value",
      "order amount",
      "sale amount",
      "invoice total",
      "total amount",
      "value",
    ],
    orderId: ["order no", "order number", "invoice number", "invoice no", "invoice", "receipt"],
  },
  // The engine's aliases already include the questionnaire wording (D-66).
  aida: {},
  "aarrr-rarra": {
    cohortPeriod: ["month", "cohort month", "start date", "cohort start", "week", "date"],
    channel: ["source", "traffic source", "medium"],
    newUsers: ["new customers", "signups", "sign ups", "acquired"],
    activated: ["activations", "signed up", "active users"],
    paying: ["paid users", "buyers", "paying customers"],
    churned: ["lost users", "lost customers", "cancelled"],
  },
  race: {
    period: ["date", "month", "week", "week of", "month of", "reporting period", "time period"],
    channel: ["medium", "platform", "marketing channel", "traffic source"],
    campaignName: ["ad name", "ad set", "promotion", "campaign title"],
    reach: ["views", "people reached", "reached", "visitors", "audience size", "exposure"],
    newAudiencePct: ["percent new", "pct new", "share new", "new visitors pct"],
    adSpend: ["cost", "ad cost", "budget", "amount spent", "spent", "marketing cost", "expenses"],
    interactions: ["engagements", "engagement", "responses", "link clicks", "taps", "enquiries"],
    microConv: ["leads", "sign ups", "signups", "inquiries", "add to cart", "carts"],
    macroConv: [
      "orders",
      "purchases",
      "conversions",
      "transactions",
      "bookings",
      "number of orders",
      "units sold",
    ],
    revenue: [
      "amount",
      "total",
      "order value",
      "sales",
      "sales amount",
      "sales value",
      "income",
      "turnover",
      "total sales",
      "gross sales",
    ],
    avgOrderValue: [
      "aov",
      "average basket",
      "avg basket",
      "average sale",
      "avg sale",
      "ticket size",
    ],
    repeatInteractions: ["returning customers", "returning buyers", "returning", "repeat orders"],
    communityGrowth: [
      "new followers",
      "followers gained",
      "follower growth",
      "new subscribers",
      "subscribers",
      "followers",
      "new members",
      "growth",
    ],
    npsScore: ["net promoter score", "net promoter", "promoter score"],
  },
  rfm: {
    customerId: [
      "cust id",
      "cust no",
      "customer no",
      "customer number",
      "customer code",
      "client number",
      "client code",
      "account id",
      "account number",
      "member id",
      "user id",
    ],
    customerName: ["full name", "customer", "client", "buyer name", "contact name", "buyer"],
    lastPurchaseDate: [
      "last order date",
      "last bought",
      "last visit",
      "last transaction",
      "last transaction date",
      "last sale",
      "last sale date",
      "last purchased",
      "latest order",
      "latest purchase",
      "most recent purchase",
      "most recent order",
      "date of last purchase",
      "date",
    ],
    totalPurchases: [
      "number of orders",
      "no of orders",
      "num orders",
      "order count",
      "purchase count",
      "number of purchases",
      "frequency",
      "visits",
      "total visits",
      "transactions",
      "total transactions",
      "times bought",
    ],
    totalRevenue: [
      "amount",
      "total",
      "total spent",
      "total amount",
      "amount spent",
      "lifetime value",
      "ltv",
      "sales",
      "total sales",
      "total value",
      "lifetime spend",
      "total order value",
      "monetary",
      "value",
    ],
  },
};

export type Table = readonly (readonly string[])[];

// One entry per analysis column, in the same order as columnsFor(engine). The value is the index of
// the file column it takes its values from, or null when it is left out.
export type ColumnChoices = readonly (number | null)[];

// Which file column each analysis column matches on its own. null means no match.
export function autoMatch(engine: EngineChoice, headers: readonly string[]): ColumnChoices {
  const defs = columnsFor(engine);
  const fieldPerColumn: readonly (string | undefined)[] =
    engine === "rfm"
      ? mapRfmHeaders(headers).fields
      : engine === "race"
        ? mapHeaders(headers).fields
        : mapClvHeaders(defs, headers).fields;
  const choices: (number | null)[] = defs.map((def) => {
    const index = fieldPerColumn.indexOf(def.field);
    return index === -1 ? null : index;
  });
  const taken = new Set(choices.filter((i): i is number => i !== null));
  // A unit in brackets, as in "Total Spent (Rs)", does not change which column it is.
  const names = headers.map((h) => normaliseHeader(h.replace(/\([^)]*\)|\[[^\]]*\]/g, " ")));
  defs.forEach((def, d) => {
    if (choices[d] !== null) return;
    const synonyms = SYNONYMS[engine][def.field] ?? [];
    const index = names.findIndex((name, i) => !taken.has(i) && synonyms.includes(name));
    if (index !== -1) {
      choices[d] = index;
      taken.add(index);
    }
  });
  return choices;
}

function matchCount(engine: EngineChoice, row: readonly string[]): number {
  return autoMatch(engine, row).filter((i) => i !== null).length;
}

// The row among the first few that matches the most analysis columns. Ties go to the earlier row,
// and a table where nothing matches suggests the first row.
export function suggestHeaderRow(engine: EngineChoice, table: Table): number {
  let best = 0;
  let bestScore = 0;
  table.slice(0, HEADER_SEARCH_ROWS).forEach((row, i) => {
    const score = matchCount(engine, row);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

export interface ColumnPlan {
  def: ColumnDef<string>;
  // Index of the chosen file column, or null.
  index: number | null;
  // Up to three non empty values from the chosen column, below the header row.
  samples: string[];
}

export function sampleValues(
  table: Table,
  headerRow: number,
  index: number | null,
  count = SAMPLE_COUNT,
): string[] {
  if (index === null) return [];
  const values: string[] = [];
  for (const row of table.slice(headerRow + 1)) {
    const value = (row[index] ?? "").trim();
    if (value !== "") values.push(value);
    if (values.length === count) break;
  }
  return values;
}

export function planColumns(
  engine: EngineChoice,
  table: Table,
  headerRow: number,
  choices: ColumnChoices,
): ColumnPlan[] {
  return columnsFor(engine).map((def, d) => ({
    def,
    index: choices[d] ?? null,
    samples: sampleValues(table, headerRow, choices[d] ?? null),
  }));
}

// Plain wording for the required columns that have no file column yet, or null when none is missing.
export function missingMessage(engine: EngineChoice, choices: ColumnChoices): string | null {
  const missing = columnsFor(engine)
    .filter((def, d) => def.required && (choices[d] ?? null) === null)
    .map((def) => def.label);
  if (missing.length === 0) return null;
  const list = missing.join(", ");
  return missing.length === 1
    ? `Pick which column in your file holds ${list}. The results cannot be worked out without it.`
    : `Pick which columns in your file hold ${list}. The results cannot be worked out without them.`;
}

// Columns whose values are percents (0 to 100): % New Audience, and Gross Margin % for CLV-NPS.
const PERCENT_FIELDS: Record<EngineChoice, readonly string[]> = {
  race: ["newAudiencePct"],
  rfm: [],
  "clv-nps": ["margin"],
  "clv-survey": [],
  orders: [],
  aida: [],
  "aarrr-rarra": [],
};

function isFraction(values: readonly string[]): boolean {
  const numbers = values.map((v) => v.trim()).filter((v) => v !== "");
  if (numbers.length === 0) return false;
  const parsed = numbers.map(Number);
  if (parsed.some((n) => !Number.isFinite(n) || n < 0 || n > 1)) return false;
  // 0 and 1 alone could be 0 percent and 1 percent, so at least one value must sit between them.
  return parsed.some((n) => n > 0 && n < 1);
}

// Fields (percent columns) whose chosen file column holds only fractions such as 0.25.
export function fractionFields(
  engine: EngineChoice,
  table: Table,
  headerRow: number,
  choices: ColumnChoices,
): string[] {
  const defs = columnsFor(engine);
  return PERCENT_FIELDS[engine].filter((field) => {
    const d = defs.findIndex((def) => def.field === field);
    const index = choices[d] ?? null;
    if (index === null) return false;
    const values = table.slice(headerRow + 1).map((row) => row[index] ?? "");
    return isFraction(values);
  });
}

function toPercent(value: string): string {
  const text = value.trim();
  if (text === "") return value;
  const n = Number(text);
  if (!Number.isFinite(n)) return value;
  return String(Number((n * 100).toFixed(6)));
}

export interface BuildOptions {
  // Fields whose values are multiplied by 100 (the fractions switch).
  convertFields?: readonly string[];
}

// The table the run path takes: the template labels as the header, then the rows below the header
// row, with only the matched columns. Rows with nothing in any matched column are dropped.
export function buildMappedTable(
  engine: EngineChoice,
  table: Table,
  headerRow: number,
  choices: ColumnChoices,
  options: BuildOptions = {},
): string[][] {
  const defs = columnsFor(engine);
  const used = defs
    .map((def, d) => ({ def, index: choices[d] ?? null }))
    .filter((c) => c.index !== null);
  const convert = new Set(options.convertFields ?? []);
  const header = used.map(({ def }) => def.label);
  const body = table
    .slice(headerRow + 1)
    .map((row) =>
      used.map(({ def, index }) => {
        const value = row[index as number] ?? "";
        return convert.has(def.field) ? toPercent(value) : value;
      }),
    )
    .filter((cells) => cells.some((cell) => cell.trim() !== ""));
  return [header, ...body];
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function readableDay(day: number): string {
  const [year, month, date] = dayNumberToIso(day).split("-").map(Number);
  return `${date} ${MONTH_NAMES[(month ?? 1) - 1]} ${year}`;
}

export interface DateReading {
  // Up to three "raw read as date" lines, one for each distinct way the dates are written.
  examples: string[];
  // How many values could not be read as a date.
  unreadable: number;
  // How many slash dates were read day first although they could be month first.
  dayFirstGuesses: number;
}

// How the Last Purchase Date values are read by the analysis (the same function the engine uses).
export function describeDates(values: readonly string[]): DateReading {
  const examples: string[] = [];
  const shapes = new Set<string>();
  let unreadable = 0;
  let dayFirstGuesses = 0;
  for (const raw of values) {
    const text = raw.trim();
    if (text === "") continue;
    const parsed = parseDateCell(text);
    if (parsed.kind === "invalid") {
      unreadable += 1;
      continue;
    }
    if (parsed.kind !== "date") continue;
    if (parsed.dayFirstGuess) dayFirstGuesses += 1;
    // One example per way of writing, so ten dates written the same way give one line.
    const shape = text.replace(/[A-Za-z]+/g, "a").replace(/\d/g, "9");
    if (!shapes.has(shape) && examples.length < SAMPLE_COUNT) {
      shapes.add(shape);
      examples.push(`${text} read as ${readableDay(parsed.day)}`);
    }
  }
  return { examples, unreadable, dayFirstGuesses };
}

// Bikram Sambat years run about 57 years ahead of AD, so 2070 to 2090 is BS in this app's market.
export const BS_YEAR_FROM = 2070;
export const BS_YEAR_TO = 2090;

export function countBikramSambat(values: readonly string[]): number {
  return values.filter((value) => {
    const years = value.match(/\d{4}/g) ?? [];
    return years.some((y) => Number(y) >= BS_YEAR_FROM && Number(y) <= BS_YEAR_TO);
  }).length;
}

// The file column that holds the dates for this analysis: Last Purchase Date for RFM, Period for RACE,
// Response Date for the CLV-NPS survey file.
export function dateFieldFor(engine: EngineChoice): string {
  if (engine === "rfm") return "lastPurchaseDate";
  if (engine === "clv-survey") return "responseDate";
  if (engine === "orders") return "orderDate";
  // The customer file has no date column, so there is nothing to find.
  return engine === "clv-nps" || engine === "aida" ? "" : "period";
}

export function columnValues(table: Table, headerRow: number, index: number | null): string[] {
  if (index === null) return [];
  return table.slice(headerRow + 1).map((row) => row[index] ?? "");
}
