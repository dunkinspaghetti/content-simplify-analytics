#!/usr/bin/env node
// Design gate (design.md "Enforcement"): only frontmatter colours, no shadow, gradient, blur, radius or emoji.
// ponytail: regex scan, not a CSS parser; good enough for tokens and Tailwind class strings.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const front = readFileSync(join(root, "design.md"), "utf8").split("---")[1];
const allowed = new Set([...front.matchAll(/'(#[0-9a-f]{6})'/gi)].map((m) => m[1].toLowerCase()));

const targets = ["src/web"];

const files = (p) => {
  if (!existsSync(p)) return [];
  if (!statSync(p).isDirectory()) return [p];
  return readdirSync(p).flatMap((f) => files(join(p, f)));
};

export function scan(text) {
  const t = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const bad = [];
  for (const m of t.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
    if (!allowed.has(m[0].toLowerCase())) bad.push(`off-palette ${m[0]}`);
  }
  const rules = {
    shadow: /(box|text)-shadow:\s*(?!none)|(?<![\w-])shadow-(?!none)/,
    gradient: /gradient\(|bg-gradient|bg-linear|bg-radial/,
    blur: /blur/,
    radius: /border-radius:\s*(?![\s0])|(?<![\w-])rounded(?!-none)/,
    emoji: /\p{Extended_Pictographic}/u,
  };
  for (const [name, re] of Object.entries(rules)) if (re.test(t)) bad.push(name);
  return bad;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const found = targets
    .flatMap((t) => files(join(root, t)))
    .filter((f) => /\.(css|tsx?|svg|html)$/.test(f))
    .flatMap((f) => scan(readFileSync(f, "utf8")).map((b) => `${f.slice(root.length)}: ${b}`));
  // Self-check so a broken regex cannot pass silently.
  if (scan("a{box-shadow:0 0 1px #123456}").length !== 2)
    throw new Error("design gate self-check failed");
  if (found.length) {
    console.error(found.join("\n"));
    process.exit(1);
  }
  console.log(`design gate: ${allowed.size} colours, clean`);
}
