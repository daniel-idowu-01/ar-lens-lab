import type { LensDiagram } from "../physics/rays";
import type { LensSettings } from "../settings";

/** One way of showing the experiment: the preview, or AR. */
export interface Mode {
  update(settings: LensSettings): LensDiagram;
  dispose(): void;
}
