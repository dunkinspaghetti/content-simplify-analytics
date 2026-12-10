// Synthetic example data for the "Try with example data" buttons. Built from the committed
// fixtures (tests/golden/race/sample and tests/golden/rfm/normal) and holding no real data. The
// RACE rows are a slice of the sample. The RFM rows keep the fixture IDs and names, with dates,
// purchase counts and amounts reworked so every group of customers appears. Both run with no
// warnings (tests/web/examples.test.ts). The report date is fixed so the example never drifts.

import { generateAarrrSample } from "../engines/aarrr-rarra/sample.ts";
import { generateAidaSample } from "../engines/aida/sample.ts";
import { generateClvNpsSample } from "../engines/clv-nps/sample.ts";
import { generateRfmSample } from "../engines/rfm/sample.ts";
import {
  AARRR_WEB_COLUMNS,
  AIDA_WEB_COLUMNS,
  CLV_COLUMNS,
  CLV_SURVEY_COLUMNS,
  type EngineChoice,
  RFM_COLUMNS,
} from "./columns.ts";
import { todayIso } from "./format.ts";

export const EXAMPLE_AS_OF_DATE = "2026-10-01";

// The 14 columns of the template, in Data Cleaning order (F9, D-51). The four optional columns the
// sample never filled (Campaign Name, Avg Order Value, Community Growth, NPS Score) are blank.
const RACE_EXAMPLE: string[][] = [
  [
    "Period",
    "Channel",
    "Campaign Name",
    "Reach / Impressions",
    "% New Audience",
    "Ad Spend",
    "Interactions / Clicks",
    "Micro-Conversions (Leads)",
    "Macro-Conversions (Sales)",
    "Revenue Generated",
    "Avg Order Value",
    "Repeat Buyers",
    "Community Growth",
    "NPS Score",
  ],
  [
    "2025-01-01",
    "Paid Social",
    "",
    "11500",
    "50",
    "800",
    "465",
    "88",
    "23",
    "1160",
    "",
    "3",
    "",
    "",
  ],
  [
    "2025-02-01",
    "Paid Social",
    "",
    "11000",
    "52",
    "780",
    "448",
    "85",
    "22",
    "1100",
    "",
    "3",
    "",
    "",
  ],
  [
    "2025-03-01",
    "Paid Social",
    "",
    "12500",
    "48",
    "850",
    "500",
    "95",
    "25",
    "1260",
    "",
    "4",
    "",
    "",
  ],
  [
    "2025-04-01",
    "Paid Social",
    "",
    "13000",
    "46",
    "900",
    "520",
    "99",
    "26",
    "1300",
    "",
    "4",
    "",
    "",
  ],
  [
    "2025-05-01",
    "Paid Social",
    "",
    "13800",
    "44",
    "950",
    "552",
    "105",
    "28",
    "1400",
    "",
    "4",
    "",
    "",
  ],
  [
    "2025-06-01",
    "Paid Social",
    "",
    "14500",
    "42",
    "1000",
    "580",
    "110",
    "29",
    "1460",
    "",
    "5",
    "",
    "",
  ],
  ["2025-01-01", "Email", "", "4800", "18", "180", "384", "115", "35", "1925", "", "14", "", ""],
  ["2025-02-01", "Email", "", "4900", "15", "185", "392", "118", "36", "1980", "", "14", "", ""],
  ["2025-03-01", "Email", "", "5100", "12", "200", "408", "122", "37", "2035", "", "15", "", ""],
  ["2025-04-01", "Email", "", "5300", "11", "215", "424", "127", "38", "2090", "", "16", "", ""],
  ["2025-05-01", "Email", "", "5500", "10", "225", "440", "132", "40", "2200", "", "16", "", ""],
  ["2025-06-01", "Email", "", "5700", "10", "230", "456", "137", "41", "2255", "", "17", "", ""],
  ["2025-01-01", "Referral", "", "3200", "55", "120", "256", "77", "23", "1380", "", "4", "", ""],
  ["2025-02-01", "Referral", "", "2800", "57", "100", "224", "67", "20", "1200", "", "4", "", ""],
  ["2025-03-01", "Referral", "", "3600", "53", "135", "288", "86", "26", "1560", "", "5", "", ""],
  ["2025-04-01", "Referral", "", "4000", "51", "150", "320", "96", "29", "1740", "", "5", "", ""],
  ["2025-05-01", "Referral", "", "4400", "49", "165", "352", "106", "32", "1920", "", "6", "", ""],
  ["2025-06-01", "Referral", "", "4800", "47", "180", "384", "115", "35", "2100", "", "6", "", ""],
];

const RFM_EXAMPLE: string[][] = [
  ["Customer ID", "Customer Name", "Last Purchase Date", "Total Purchases", "Total Revenue"],
  ["C0001", "Maya Rai", "2026-09-28", "14", "4793"],
  ["C0002", "Maya Rai", "2026-09-22", "5", "13425"],
  ["C0003", "Puja Magar", "2026-09-17", "28", "13981"],
  ["C0004", "Sita Tamang", "2026-09-11", "11", "14634"],
  ["C0005", "Ram Adhikari", "2026-09-05", "23", "42159"],
  ["C0006", "Ram Karki", "2026-08-29", "13", "38116"],
  ["C0007", "Hari Gurung", "2026-08-21", "12", "12173"],
  ["C0008", "Gita Rai", "2026-08-14", "9", "3438"],
  ["C0009", "Sita Sharma", "2026-08-07", "1", "1163"],
  ["C0010", "Puja Thapa", "2026-07-29", "11", "12765"],
  ["C0011", "Bikash Shrestha", "2026-07-21", "10", "14543"],
  ["C0012", "Anita Tamang", "2026-07-13", "8", "10656"],
  ["C0013", "Maya Adhikari", "2026-07-05", "4", "626"],
  ["C0014", "Anita Gurung", "2026-06-26", "2", "1048"],
  ["C0015", "Sita Sharma", "2026-06-13", "5", "3463"],
  ["C0016", "Suman Rai", "2026-05-29", "10", "16702"],
  ["C0017", "Bikash Karki", "2026-05-14", "4", "612"],
  ["C0018", "Sita Sharma", "2026-04-29", "2", "1250"],
  ["C0019", "Suman Tamang", "2026-04-14", "10", "6562"],
  ["C0020", "Puja Rai", "2026-03-25", "4", "5092"],
  ["C0021", "Hari Sharma", "2026-02-28", "7", "3426"],
  ["C0022", "Hari Karki", "2026-02-03", "5", "1427"],
  ["C0023", "Sita Shrestha", "2026-01-04", "5", "5676"],
  ["C0024", "Hari Sharma", "2025-12-05", "4", "6966"],
  ["C0025", "Anita Magar", "2025-10-26", "2", "2229"],
  ["C0026", "Hari Gurung", "2026-09-19", "9", "7173"],
  ["C0027", "Hari Tamang", "2026-09-13", "9", "26316"],
  ["C0028", "Rajan Thapa", "2026-09-01", "5", "3993"],
  ["C0029", "Anita Sharma", "2026-08-10", "29", "20387"],
  ["C0030", "Sita Magar", "2026-07-18", "15", "19179"],
  ["C0031", "Rajan Magar", "2026-06-23", "4", "5031"],
  ["C0032", "Anita Rai", "2026-05-24", "10", "6929"],
  ["C0033", "Suman Rai", "2026-04-24", "1", "200"],
  ["C0034", "Suman Karki", "2026-03-15", "7", "2112"],
  ["C0035", "Maya Gurung", "2026-01-14", "5", "5031"],
  ["C0036", "Gita Adhikari", "2025-11-05", "3", "2100"],
];

export function exampleTable(engine: EngineChoice): string[][] {
  return (engine === "rfm" ? RFM_EXAMPLE : RACE_EXAMPLE).map((row) => [...row]);
}

// The sample the "Try with example data" button loads (wave 4.2). RFM gets the seeded generic
// sample counted back from today, so it never ages. RACE has no generator yet and keeps the fixed
// example and its fixed date. The fixed example stays for the mockups and the tests.
export function sampleRequest(engine: EngineChoice): {
  table: string[][];
  asOfDate: string;
  responses?: string[][];
} {
  if (engine === "clv-nps") {
    // Fixed report date, so the survey months in the example never drift (as for RACE).
    const sample = generateClvNpsSample({ asOfDate: EXAMPLE_AS_OF_DATE });
    const grid = (columns: typeof CLV_COLUMNS, rows: readonly object[]) => [
      columns.map((c) => c.label),
      ...rows.map((r) => columns.map((c) => String((r as Record<string, unknown>)[c.field] ?? ""))),
    ];
    return {
      table: grid(CLV_COLUMNS, sample.customers),
      responses: grid(CLV_SURVEY_COLUMNS, sample.responses),
      asOfDate: EXAMPLE_AS_OF_DATE,
    };
  }
  if (engine === "aarrr-rarra") {
    // Fixed report date, so the example cohort months never drift.
    const rows = generateAarrrSample({ asOfDate: EXAMPLE_AS_OF_DATE });
    return {
      table: [
        AARRR_WEB_COLUMNS.map((c) => c.label),
        ...rows.map((r) =>
          AARRR_WEB_COLUMNS.map((c) => String(r[c.field as keyof typeof r] ?? "")),
        ),
      ],
      asOfDate: EXAMPLE_AS_OF_DATE,
    };
  }
  if (engine === "aida") {
    // Fixed report date, like CLV-NPS and RACE, so the example timestamps never drift.
    const rows = generateAidaSample({ asOfDate: EXAMPLE_AS_OF_DATE });
    return {
      table: [
        AIDA_WEB_COLUMNS.map((c) => c.label),
        ...rows.map((r) => AIDA_WEB_COLUMNS.map((c) => String(r[c.field as keyof typeof r] ?? ""))),
      ],
      asOfDate: EXAMPLE_AS_OF_DATE,
    };
  }
  if (engine !== "rfm") return { table: exampleTable(engine), asOfDate: EXAMPLE_AS_OF_DATE };
  const asOfDate = todayIso();
  const rows = generateRfmSample({ asOfDate });
  return {
    table: [
      RFM_COLUMNS.map((c) => c.label),
      ...rows.map((r) => RFM_COLUMNS.map((c) => String(r[c.field as keyof typeof r] ?? ""))),
    ],
    asOfDate,
  };
}
