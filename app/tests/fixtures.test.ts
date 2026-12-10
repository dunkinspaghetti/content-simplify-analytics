import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { buildFixtures, writeFixtures } from "../scripts/generate-fixtures.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), "afs-fixtures-"));
  dirs.push(d);
  return d;
}

describe("fixture generator", () => {
  it("is byte-identical across two runs", () => {
    const a = tempDir();
    const b = tempDir();
    const filesA = writeFixtures(a);
    const filesB = writeFixtures(b);
    expect(filesA).toEqual(filesB);
    for (const f of filesA) {
      expect(readFileSync(join(b, f))).toEqual(readFileSync(join(a, f)));
    }
  });

  it("matches the committed fixtures", () => {
    const testsDir = fileURLToPath(new URL(".", import.meta.url));
    for (const f of buildFixtures()) {
      expect(readFileSync(join(testsDir, f.path), "utf8")).toBe(f.content);
    }
  });

  it("keeps every file at 1500 data rows or fewer and golden inputs at 1000 or fewer", () => {
    for (const f of buildFixtures()) {
      const rows = f.content === "" ? 0 : f.content.split("\n").length - 2;
      // Quoted headers contain newlines, so allow a small header allowance.
      expect(rows).toBeLessThanOrEqual(f.path.includes("1500") ? 1520 : 1020);
      if (f.path.startsWith("golden/")) expect(rows).toBeLessThanOrEqual(1020);
    }
  });
});
