// First-load budget: the JS and CSS that dist/index.html pulls in, gzipped, must stay under 400 KB.
// Lazy chunks (charts, per tool) are not referenced from index.html, so they do not count here.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BUDGET = 400 * 1024;
const html = readFileSync("dist/index.html", "utf8");
const files = [...html.matchAll(/(?:src|href)="\/?(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
if (files.length === 0) throw new Error("size budget: no assets found in dist/index.html");
let total = 0;
for (const f of files) total += gzipSync(readFileSync(`dist/${f}`)).length;
console.log(`first load ${(total / 1024).toFixed(1)} KB gzipped, budget ${BUDGET / 1024} KB`);
if (total > BUDGET) process.exit(1);
