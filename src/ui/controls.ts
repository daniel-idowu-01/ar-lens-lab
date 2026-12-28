import { captionFor } from "../physics/caption";
import type { LensDiagram } from "../physics/rays";
import { F_RANGE, U_RANGE, type LensSettings } from "../settings";

export function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

/** Connects the two sliders, and shows the caption and numbers for the result. */
export function setUpControls(onChange: () => void) {
  const u = setUpSlider("u", U_RANGE, onChange);
  const f = setUpSlider("f", F_RANGE, onChange);
  const caption = byId("caption");
  const readout = byId("readout");

  return {
    settings: (): LensSettings => ({ u: u.valueAsNumber, f: f.valueAsNumber }),
    show(diagram: LensDiagram): void {
      byId("u-value").textContent = `u = ${u.value} cm`;
      byId("f-value").textContent = `f = ${f.value} cm`;
      const text = captionFor(diagram);
      // Only touch the caption when it changes, so screen readers don't repeat it.
      if (caption.textContent !== text) caption.textContent = text;
      const { result } = diagram;
      readout.textContent =
        result.kind === "none"
          ? "Object at the focal point (u = f)"
          : `Image: v = ${tidy(result.v)} cm, m = ${tidy(result.m)}`;
    },
  };
}

function setUpSlider(name: "u" | "f", range: typeof U_RANGE, onChange: () => void): HTMLInputElement {
  const slider = byId<HTMLInputElement>(`${name}-slider`);
  // Limits first: the browser forces the value inside whatever limits are set.
  slider.min = String(range.min);
  slider.max = String(range.max);
  slider.step = String(range.step);
  slider.value = String(range.start);
  slider.addEventListener("input", onChange);
  return slider;
}

function tidy(value: number): string {
  return String(Number(value.toFixed(2))).replace("-", "−");
}
