// Writes tests/fixtures/rfm-export-title-row.csv from tests/golden/rfm/normal/input.csv.
// It looks like a shop's own export: two title lines above the header, column names that differ
// from the template, the columns in another order, and two extra columns. The values are the same
// synthetic values as the template, so the RFM result must be the same.
// Plain Node only. Run from app/: node scripts/make-export-fixture.ts

import { readFileSync, writeFileSync } from "node:fs";

const SOURCE = new URL("../tests/golden/rfm/normal/input.csv", import.meta.url);
const TARGET = new URL("../tests/fixtures/rfm-export-title-row.csv", import.meta.url);

const lines = readFileSync(SOURCE, "utf8").trim().split(/\r?\n/);
const rows = lines.slice(1).map((line) => line.split(","));
const regions = ["East", "West", "Central"];

const out: string[] = [
  "Customer export (synthetic test file),,,,,,",
  "Made up for tests. Not real data.,,,,,,",
  "Cust No,Full Name,Region,Amount Spent,Number of Orders,Last Order Date,Notes",
];
rows.forEach(([id, name, date, purchases, revenue], i) => {
  out.push([id, name, regions[i % regions.length], revenue, purchases, date, ""].join(","));
});
writeFileSync(TARGET, `${out.join("\n")}\n`);
console.log(`wrote ${rows.length} rows to ${TARGET.pathname}`);
