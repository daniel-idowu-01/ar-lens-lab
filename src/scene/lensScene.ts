import {
  AmbientLight,
  ConeGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type Material,
} from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { buildDiagram, type DrawnRay, type LensDiagram, type RayId, type Segment } from "../physics/rays";
import { AREA, AXIS_HEIGHT, OBJECT_HEIGHT, type LensSettings } from "../settings";
import { Arrow } from "./arrow";
import { Strokes } from "./strokes";

/** Colour-blind-friendly colours. The numbers mean colour is never the only clue. */
const RAYS: { id: RayId; number: string; color: string }[] = [
  { id: "parallel", number: "1", color: "#ffa62b" },
  { id: "centre", number: "2", color: "#5cc8ff" },
  { id: "focal", number: "3", color: "#4be3a4" },
];
const LENS_RADIUS = 9;

/**
 * The whole experiment. It knows nothing about cameras or cards: the preview and
 * AR modes each place this same group wherever they need it. 1 unit = 1 cm.
 * The card's centre is the origin and y points up, away from the desk.
 */
export class LensScene extends Group {
  private readonly diagram = new Group();
  private readonly object = new Arrow("#ffe14d");
  private readonly image = new Arrow("#ff7ac6");
  private readonly objectLabel = label("Object", 0.5, 1.4);
  private readonly imageLabel = label("Image", 0.5, 1.4);
  private readonly lens = makeLens();
  private readonly focalMarks = [
    { times: -1, text: "F", size: 0.6 },
    { times: 1, text: "F′", size: 0.6 },
    { times: -2, text: "2F", size: 0.35 },
    { times: 2, text: "2F′", size: 0.35 },
  ].map(({ times, text, size }) => {
    const dot = new Mesh(new SphereGeometry(size, 12, 8), new MeshBasicMaterial({ color: "#ffffff" }));
    // Rays travel above the axis on the left and below it on the right, so the
    // letters go on the emptier side.
    dot.add(label(text, 0.5, times < 0 ? -0.5 : 1.5));
    return { dot, times };
  });
  private readonly rays = RAYS.map(({ id, number, color }, index) => {
    const line = new Strokes(color, 0.22);
    const arrowheads = [0, 1].map(
      () => new Mesh(new ConeGeometry(0.5, 1.5, 8), new MeshBasicMaterial({ color })),
    );
    const tag = label(number, 0.5, 0.5, "ray");
    tag.element.style.background = color;
    return { id, line, arrowheads, tag, index };
  });

  constructor() {
    super();
    const axis = new Strokes("#d5deea", 0.14);
    axis.set([{ from: { x: -AREA.maxX, y: 0 }, to: { x: AREA.maxX, y: 0 } }]);
    // Textbook convention: rays bend at the lens's centre line, even beyond the glass.
    const lensLine = new Strokes("#d5deea", 0.12);
    lensLine.set([], [{ from: { x: 0, y: -AREA.maxY }, to: { x: 0, y: AREA.maxY } }]);

    const sun = new DirectionalLight("#ffffff", 2);
    sun.position.set(10, 40, 30);
    // The light must aim at this scene, wherever the card is, not at a fixed spot.
    this.add(new AmbientLight("#ffffff", 1.6), sun, sun.target);

    this.diagram.position.y = AXIS_HEIGHT;
    this.diagram.add(axis, lensLine, this.lens, this.object, this.image, this.objectLabel, this.imageLabel);
    this.diagram.add(...this.focalMarks.map((m) => m.dot));
    for (const r of this.rays) this.diagram.add(r.line, ...r.arrowheads, r.tag);
    this.add(this.diagram);
  }

  /** Redraws everything for new slider values, and returns the physics for the caption. */
  update({ u, f }: LensSettings): LensDiagram {
    const diagram = buildDiagram(u, f, OBJECT_HEIGHT, AREA);
    const { result, objectTip, imageTip, imageFits } = diagram;

    this.object.set(objectTip.x, objectTip.y);
    // Inside f, the dashed lines fill the space above the object, so label it from below.
    const labelBelow = result.kind === "virtual";
    this.objectLabel.position.set(objectTip.x, labelBelow ? 0 : objectTip.y, 0);
    this.objectLabel.center.y = labelBelow ? -1.6 : 1.4;

    const showImage = imageTip !== null && imageFits;
    this.image.visible = showImage;
    this.imageLabel.visible = showImage;
    if (showImage) {
      const virtual = result.kind === "virtual";
      this.image.set(imageTip.x, imageTip.y, virtual ? 0.7 : 1);
      this.imageLabel.position.set(imageTip.x, imageTip.y, 0);
      this.imageLabel.center.y = virtual ? 1.4 : -0.4;
      this.imageLabel.element.textContent = virtual ? "Virtual image" : "Real image";
    }

    for (const { dot, times } of this.focalMarks) {
      dot.position.x = times * f;
      dot.visible = Math.abs(dot.position.x) <= AREA.maxX;
    }
    this.lens.scale.x = 10 / f; // a stronger lens (shorter f) is fatter

    // Rays bunch together near a distant real image, so number them by the lens instead.
    const tagsByLens = result.kind === "real" && result.v > AREA.maxX * 0.6;
    for (const ray of this.rays) {
      this.drawRay(ray, diagram.rays.find((r) => r.id === ray.id), f, tagsByLens);
    }
    return diagram;
  }

  private drawRay(
    view: (typeof this.rays)[number],
    ray: DrawnRay | undefined,
    f: number,
    tagsByLens: boolean,
  ): void {
    view.line.set(ray?.solid ?? [], ray?.dashed ?? []);
    view.arrowheads.forEach((head, i) => {
      const segment = ray?.solid[i];
      head.visible = segment !== undefined && lengthOf(segment) > 3;
      if (!segment || !head.visible) return;
      // After the lens, keep clear of both the ray's number and the image tip.
      const afterLens = segment.from.x === 0;
      const wanted = tagsByLens ? f * 1.5 : f * 0.5;
      const p = pointAlong(segment, afterLens ? Math.min(wanted, lengthOf(segment) / 2) : lengthOf(segment) / 2);
      head.position.set(p.x, p.y, 0);
      head.rotation.z = Math.atan2(segment.to.y - segment.from.y, segment.to.x - segment.from.x) - Math.PI / 2;
    });

    // Otherwise number each ray near its far end, staggered so close rays stay readable.
    const last = ray?.solid.at(-1);
    view.tag.visible = last !== undefined;
    if (last) {
      const length = lengthOf(last);
      const leavesLens = last.from.x === 0;
      // Near the focal point ray 3 is cut off before the lens; number its very end,
      // away from the "F" label it passes.
      const nearEnd = leavesLens ? Math.max(length * 0.3, length - 1 - view.index * 4) : length;
      const p = pointAlong(last, tagsByLens && leavesLens ? f * 0.4 : nearEnd);
      view.tag.position.set(p.x, p.y, 0);
    }
  }

  /** Frees graphics memory and removes the label elements from the page. */
  dispose(): void {
    this.traverse((node) => {
      if (node instanceof CSS2DObject) node.element.remove();
      if (node instanceof InstancedMesh) node.dispose();
      if (node instanceof Mesh) {
        node.geometry.dispose();
        (node.material as Material).dispose();
      }
    });
    this.removeFromParent();
  }
}

function lengthOf({ from, to }: Segment): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

function pointAlong(s: Segment, distance: number): { x: number; y: number } {
  const t = distance / lengthOf(s);
  return { x: s.from.x + t * (s.to.x - s.from.x), y: s.from.y + t * (s.to.y - s.from.y) };
}

/** Text drawn by the browser on top of the 3D view, so it stays sharp at any distance. */
function label(text: string, centreX: number, centreY: number, kind = ""): CSS2DObject {
  const element = document.createElement("div");
  element.className = `label ${kind}`;
  element.textContent = text;
  const object = new CSS2DObject(element);
  object.center.set(centreX, centreY);
  return object;
}

/** A double-curved glass disc: half its outline, spun around the axis. */
function makeLens(): Group {
  const halfThickness = 1.5;
  const outline = Array.from({ length: 17 }, (_, i) => {
    const angle = (i / 16) * Math.PI;
    const r = LENS_RADIUS * Math.sin(angle);
    const bulge = halfThickness * (1 - (r / LENS_RADIUS) ** 2);
    return new Vector2(r, i <= 8 ? -bulge : bulge);
  });
  const glass = new Mesh(
    new LatheGeometry(outline, 40),
    new MeshLambertMaterial({ color: "#a9dcff", transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false }),
  );
  glass.rotation.z = -Math.PI / 2; // spun around y, so tip it over to face along x
  const rim = new Mesh(
    new TorusGeometry(LENS_RADIUS, 0.15, 8, 48),
    new MeshLambertMaterial({ color: "#d8f0ff" }),
  );
  rim.rotation.y = Math.PI / 2;
  return new Group().add(glass, rim);
}
