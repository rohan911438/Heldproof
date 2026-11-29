import { describe, expect, it } from "vitest";
import { mapPool } from "@/lib/concurrency";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("keeps same-origin paths", () => {
    expect(safeNext("/app/meetings?x=1")).toBe("/app/meetings?x=1");
  });
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "", "/a\nb", 42, null])("rejects %s", (v) => {
    expect(safeNext(v, "/fallback")).toBe("/fallback");
  });
});

describe("mapPool", () => {
  it("preserves order and caps concurrency", async () => {
    let inFlight = 0;
    let peak = 0;
    const out = await mapPool([5, 1, 4, 2, 3], 2, async (n) => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, n * 3));
      inFlight--;
      return n * 10;
    });
    expect(out).toEqual([50, 10, 40, 20, 30]);
    expect(peak).toBe(2);
  });
  it("handles empty input", async () => {
    expect(await mapPool([], 4, async () => 1)).toEqual([]);
  });
});

describe("uploads", async () => {
  const { evidenceContentType, isSafeSvg } = await import("@/lib/uploads");
  it("derives evidence types from the extension, not the browser", () => {
    expect(evidenceContentType("Call Recording.MP4")).toBe("video/mp4");
    expect(evidenceContentType("notes.pdf")).toBe("application/pdf");
    expect(evidenceContentType("page.html")).toBeNull();
    expect(evidenceContentType("run.exe")).toBeNull();
    expect(evidenceContentType("noextension")).toBeNull();
  });
  it("rejects scripted SVGs", () => {
    expect(isSafeSvg('<svg xmlns="http://www.w3.org/2000/svg"><circle r="4"/></svg>')).toBe(true);
    expect(isSafeSvg("<svg><script>alert(1)</script></svg>")).toBe(false);
    expect(isSafeSvg('<svg onload="x()"></svg>')).toBe(false);
    expect(isSafeSvg('<svg><a href="javascript:x()">a</a></svg>')).toBe(false);
  });
});
