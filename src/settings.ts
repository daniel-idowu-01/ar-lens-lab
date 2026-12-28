/** Sizes and limits shared by the sliders and the 3D scene. All in cm. */
export const OBJECT_HEIGHT = 5;
export const AREA = { maxX: 36, maxY: 15 };
export const U_RANGE = { min: 4, max: 36, step: 0.5, start: 30 };
export const F_RANGE = { min: 6, max: 14, step: 0.5, start: 10 };

/** The axis floats this high, so an upside-down image never sinks into the desk. */
export const AXIS_HEIGHT = AREA.maxY + 1;

export interface LensSettings {
  u: number;
  f: number;
}

/**
 * Width of the card's printed pattern, in scene units. The scene is drawn at
 * about a third of life size, so its 72 cm axis spans about 24 cm of desk. A
 * bigger number makes the experiment smaller compared with the card.
 */
export const CARD_PATTERN_WIDTH = 56;

/** The card in mm; must match PAGE and ART in tools/make-card.mjs. */
export const CARD_MM = { width: 210, height: 148, patternWidth: 190, patternHeight: 130 };
