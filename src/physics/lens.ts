/**
 * Thin converging lens, "real is positive" convention. All lengths in cm.
 *
 *   1/f = 1/u + 1/v   =>   v = u*f / (u - f)
 *   m = -v / u        (negative m means the image is upside down)
 */

export type ImageSize = "smaller" | "same" | "larger";

export type LensResult =
  | { kind: "none" }
  | { kind: "real" | "virtual"; v: number; m: number; size: ImageSize };

/**
 * How close (as a fraction of f) counts as "exactly at" f or 2f.
 * A slider rarely lands on an exact value, and dividing by a tiny (u - f)
 * would put the image absurdly far away.
 */
export const TOLERANCE = 0.01;

export function solveLens(u: number, f: number): LensResult {
  assertPositive("u", u);
  assertPositive("f", f);

  if (Math.abs(u - f) <= TOLERANCE * f) return { kind: "none" };

  const v = (u * f) / (u - f);
  const m = -v / u;
  return { kind: v > 0 ? "real" : "virtual", v, m, size: imageSize(u, f) };
}

function imageSize(u: number, f: number): ImageSize {
  if (Math.abs(u - 2 * f) <= TOLERANCE * f) return "same";
  return u > 2 * f ? "smaller" : "larger";
}

export function assertPositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive number, got ${value}`);
  }
}
