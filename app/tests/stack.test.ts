import { describe, expect, it } from "vitest";

// Proves the W1.1 libraries resolve. The dashboards (W6) and the XLSX export (W4.3) use them.
describe("stack", () => {
  it("loads echarts", async () => {
    const echarts = await import("echarts");
    expect(typeof echarts.init).toBe("function");
  });
  it("loads write-excel-file for the XLSX export", async () => {
    const mod = await import("write-excel-file/universal");
    expect(typeof mod.default).toBe("function");
  });
});
