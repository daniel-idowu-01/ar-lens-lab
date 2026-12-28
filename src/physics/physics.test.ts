import { describe, expect, it } from "vitest";
import { captionFor } from "./caption";
import { solveLens } from "./lens";
import { buildDiagram, heightAt, principalRays, type Segment } from "./rays";

const f = 10;
const h = 4;
const area = { maxX: 60, maxY: 20 };

describe("solveLens", () => {
  it.each([
    { u: 30, v: 15, m: -0.5, kind: "real", size: "smaller" },
    { u: 20, v: 20, m: -1, kind: "real", size: "same" },
    { u: 15, v: 30, m: -2, kind: "real", size: "larger" },
    { u: 5, v: -10, m: 2, kind: "virtual", size: "larger" },
  ])("u = $u gives v = $v, m = $m", ({ u, v, m, kind, size }) => {
    expect(solveLens(u, f)).toEqual({
      kind,
      size,
      v: expect.closeTo(v, 10),
      m: expect.closeTo(m, 10),
    });
  });

  it.each([10, 9.95, 10.05])("u = %d (at the focal point) gives no image", (u) => {
    expect(solveLens(u, f)).toEqual({ kind: "none" });
  });

  it("switches from virtual to real either side of the focal point", () => {
    expect(solveLens(9.8, f).kind).toBe("virtual");
    expect(solveLens(10.2, f).kind).toBe("real");
  });

  it.each([0, -5, NaN, Infinity])("rejects %d as a distance", (bad) => {
    expect(() => solveLens(bad, f)).toThrow(RangeError);
    expect(() => solveLens(20, bad)).toThrow(RangeError);
  });
});

describe("principalRays", () => {
  const cases = [5, 10, 15].flatMap((focal) =>
    [0.3, 0.5, 0.9, 1.1, 1.5, 2, 3, 5].map((ratio) => ({ focal, u: focal * ratio })),
  );

  it.each(cases)("all three meet at the image tip (f = $focal, u = $u)", ({ focal, u }) => {
    const result = solveLens(u, focal);
    if (result.kind === "none") throw new Error("expected an image");
    const rays = principalRays(u, focal, h);
    expect(rays.map((r) => r.id)).toEqual(["parallel", "centre", "focal"]);
    for (const ray of rays) {
      expect(heightAt(ray, result.v)).toBeCloseTo(result.m * h, 8);
    }
  });

  it.each([5, 15, 30])("each follows its own rule (u = %d)", (u) => {
    const [parallel, centre, focal] = principalRays(u, f, h);
    // 1: level until the lens, then through the far focal point
    expect(parallel!.atLens.y).toBe(h);
    expect(heightAt(parallel!, f)).toBeCloseTo(0, 10);
    // 2: same slope before and after the lens
    expect(centre!.atLens.y).toBe(0);
    expect(centre!.slope).toBeCloseTo((0 - h) / u, 10);
    // 3: tip, near focal point and lens crossing are in line; level afterwards
    const { start, atLens, slope } = focal!;
    const slopeBefore = (atLens.y - start.y) / (atLens.x - start.x);
    expect(start.y + slopeBefore * (-f - start.x)).toBeCloseTo(0, 10);
    expect(slope).toBe(0);
  });

  it("are parallel after the lens when the object is at the focal point", () => {
    const rays = principalRays(10, f, h);
    expect(rays.map((r) => r.id)).toEqual(["parallel", "centre"]);
    expect(rays[0]!.slope).toBeCloseTo(rays[1]!.slope, 10);
  });
});

describe("buildDiagram", () => {
  const dashedCount = (u: number) =>
    buildDiagram(u, f, h, area).rays.reduce((n, r) => n + r.dashed.length, 0);

  it("draws dashed lines only for a virtual image", () => {
    expect(dashedCount(30)).toBe(0);
    expect(dashedCount(10)).toBe(0);
    expect(dashedCount(5)).toBeGreaterThan(0);
  });

  it("ends every backward extension at the virtual image tip", () => {
    const { rays, imageTip } = buildDiagram(5, f, h, area);
    expect(imageTip).toEqual({ x: -10, y: 8 });
    for (const ray of rays) {
      expect(ray.dashed[0]!.to.x).toBeCloseTo(-10, 10);
      expect(ray.dashed[0]!.to.y).toBeCloseTo(8, 10);
    }
  });

  it("puts a real image below the axis on the far side", () => {
    const { imageTip, imageFits } = buildDiagram(30, f, h, area);
    expect(imageTip).toEqual({ x: 15, y: -2 });
    expect(imageFits).toBe(true);
  });

  it.each([3, 5, 9.8, 10, 10.2, 11, 20, 45])("keeps every line in the drawing area (u = %d)", (u) => {
    const { rays } = buildDiagram(u, f, h, area);
    const segments: Segment[] = rays.flatMap((r) => [...r.solid, ...r.dashed]);
    expect(segments.length).toBeGreaterThan(0);
    for (const p of segments.flatMap((s) => [s.from, s.to])) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(area.maxX + 1e-9);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(area.maxY + 1e-9);
    }
  });
});

describe("captionFor", () => {
  it.each([
    [30, "The image is real, upside down and smaller."],
    [20, "The image is real, upside down and the same size."],
    [15, "The image is real, upside down and larger."],
    [10, "No image forms: the refracted rays are parallel and never meet."],
    [5, "The image is virtual, upright and larger."],
    [10.2, "The image is real, upside down and larger, but too far away to show here."],
    [9.8, "The image is virtual, upright and larger, but too far away to show here."],
  ])("u = %d", (u, caption) => {
    expect(captionFor(buildDiagram(u, f, h, area))).toBe(caption);
  });
});
