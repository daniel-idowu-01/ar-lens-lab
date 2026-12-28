/**
 * The three principal rays, as plain 2D line segments.
 *
 * Coordinates: the lens is the vertical line x = 0 and the principal axis is
 * y = 0. Light travels left to right. The object stands at x = -u, so a real
 * image is at x = +v, and a virtual image (negative v) lands on the left.
 */
import { assertPositive, solveLens, type LensResult } from "./lens";

export interface Point {
  x: number;
  y: number;
}

export interface Segment {
  from: Point;
  to: Point;
}

export type RayId = "parallel" | "centre" | "focal";

/** A ray before any cropping: exact maths, used by the tests. */
export interface Ray {
  id: RayId;
  /** Where the ray leaves the object. */
  start: Point;
  /** Where it crosses the lens plane. */
  atLens: Point;
  /** Slope (dy/dx) after the lens. */
  slope: number;
}

/** The part of a ray that fits inside the drawing area. */
export interface DrawnRay {
  id: RayId;
  /** Real light: object to lens, then onwards. */
  solid: Segment[];
  /** Not real light: where the ray appears to come from, or is aimed from. */
  dashed: Segment[];
}

export interface DrawingArea {
  /** Furthest distance drawn on either side of the lens. */
  maxX: number;
  /** Furthest distance drawn above or below the axis. */
  maxY: number;
}

export interface LensDiagram {
  result: LensResult;
  objectTip: Point;
  /** Null when no image forms. */
  imageTip: Point | null;
  /** False when there is no image, or it falls outside the drawing area. */
  imageFits: boolean;
  rays: DrawnRay[];
}

/**
 * Exact rays from the object's tip. When the object is at the focal point the
 * "focal" ray is left out: its line would run straight up and never reach the lens.
 */
export function principalRays(u: number, f: number, objectHeight: number): Ray[] {
  assertPositive("objectHeight", objectHeight);
  const result = solveLens(u, f);
  const h = objectHeight;
  const start = { x: -u, y: h };

  const rays: Ray[] = [
    // 1. Parallel to the axis, then bent through the far focal point (f, 0).
    { id: "parallel", start, atLens: { x: 0, y: h }, slope: -h / f },
    // 2. Straight through the centre of the lens.
    { id: "centre", start, atLens: { x: 0, y: 0 }, slope: -h / u },
  ];

  if (result.kind !== "none") {
    // 3. Along the line through the near focal point (-f, 0), then parallel.
    const slopeToLens = -h / (u - f);
    rays.push({ id: "focal", start, atLens: { x: 0, y: slopeToLens * f }, slope: 0 });
  }
  return rays;
}

/** Height of the refracted ray (or its backward extension) at position x. */
export function heightAt(ray: Ray, x: number): number {
  return ray.atLens.y + ray.slope * (x - ray.atLens.x);
}

export function buildDiagram(
  u: number,
  f: number,
  objectHeight: number,
  area: DrawingArea,
): LensDiagram {
  assertPositive("maxX", area.maxX);
  assertPositive("maxY", area.maxY);

  const result = solveLens(u, f);
  const imageTip = result.kind === "none" ? null : { x: result.v, y: result.m * objectHeight };
  const imageFits =
    imageTip !== null && Math.abs(imageTip.x) <= area.maxX && Math.abs(imageTip.y) <= area.maxY;

  const rays = principalRays(u, f, objectHeight).map((ray): DrawnRay => {
    const solid: Segment[] = [
      { from: ray.start, to: ray.atLens },
      { from: ray.atLens, to: { x: area.maxX, y: heightAt(ray, area.maxX) } },
    ];
    const dashed: Segment[] = [];
    if (result.kind === "virtual") {
      // Trace the refracted ray backwards to where it seems to come from.
      dashed.push({ from: ray.atLens, to: { x: result.v, y: heightAt(ray, result.v) } });
      // The object is inside f, so show that ray 3 is lined up with the near focal point.
      if (ray.id === "focal") dashed.push({ from: { x: -f, y: 0 }, to: ray.start });
    }
    return { id: ray.id, solid: crop(solid, area), dashed: crop(dashed, area) };
  });

  return { result, objectTip: { x: -u, y: objectHeight }, imageTip, imageFits, rays };
}

function crop(segments: Segment[], area: DrawingArea): Segment[] {
  return segments.map((s) => clip(s, area)).filter((s) => s !== null);
}

/**
 * Cut a segment to the drawing area (Liang-Barsky algorithm): t = 0 is the
 * start of the segment and t = 1 is the end; each edge narrows the range kept.
 */
function clip({ from, to }: Segment, { maxX, maxY }: DrawingArea): Segment | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, from.x + maxX],
    [dx, maxX - from.x],
    [-dy, from.y + maxY],
    [dy, maxY - from.y],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null; // runs alongside this edge, outside it
    } else if (p < 0) {
      t0 = Math.max(t0, q / p);
    } else {
      t1 = Math.min(t1, q / p);
    }
  }
  if (t0 >= t1) return null;
  const at = (t: number): Point => ({ x: from.x + t * dx, y: from.y + t * dy });
  return { from: t0 === 0 ? from : at(t0), to: t1 === 1 ? to : at(t1) };
}
