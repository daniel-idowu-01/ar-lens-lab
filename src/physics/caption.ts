import type { LensDiagram } from "./rays";

/** One plain-English line describing the image. */
export function captionFor({ result, imageFits }: LensDiagram): string {
  if (result.kind === "none") {
    return "No image forms: the refracted rays are parallel and never meet.";
  }
  const way = result.kind === "real" ? "upside down" : "upright";
  const size = result.size === "same" ? "the same size" : result.size;
  const caption = `The image is ${result.kind}, ${way} and ${size}`;
  return imageFits ? `${caption}.` : `${caption}, but too far away to show here.`;
}
