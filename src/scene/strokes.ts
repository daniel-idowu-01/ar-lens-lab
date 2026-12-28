import {
  BackSide,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type ColorRepresentation,
} from "three";
import type { Segment } from "../physics/rays";

const UP = new Vector3(0, 1, 0);
const DASH = 0.9;
const GAP = 0.7;
const MAX_PIECES = 160;
const OUTLINE = 1.9; // outline thickness compared with the line

/**
 * Thick lines, solid or dashed. Browsers draw ordinary 3D lines one pixel wide,
 * so each line is a thin cylinder instead. "Instanced" means the graphics chip
 * draws every piece in one go, which matters on a mid-range phone.
 *
 * Each line has a dark edge, so it stays visible over any camera picture. The
 * edge is a fatter dark copy drawn inside out, so only its rim shows.
 */
export class Strokes extends InstancedMesh<CylinderGeometry, MeshBasicMaterial> {
  private readonly outline: InstancedMesh;

  constructor(color: ColorRepresentation, private readonly radius: number) {
    super(new CylinderGeometry(1, 1, 1, 6), new MeshBasicMaterial({ color }), MAX_PIECES);
    this.count = 0;
    this.frustumCulled = false; // pieces move, so the cached bounds would be wrong
    this.outline = new InstancedMesh(
      new CylinderGeometry(OUTLINE, OUTLINE, 1, 6),
      new MeshBasicMaterial({ color: "#0b1524", side: BackSide }),
      MAX_PIECES,
    );
    this.outline.instanceMatrix = this.instanceMatrix; // same places, no extra work
    this.outline.frustumCulled = false;
    this.outline.count = 0;
    this.add(this.outline);
  }

  set(solid: Segment[], dashed: Segment[] = []): void {
    this.count = 0;
    for (const s of solid) this.addPiece(s, 0, 1);
    for (const s of dashed) {
      const length = Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y);
      for (let d = 0; d < length; d += DASH + GAP) {
        this.addPiece(s, d / length, Math.min(d + DASH, length) / length);
      }
    }
    this.outline.count = this.count;
    this.instanceMatrix.needsUpdate = true;
  }

  /** Adds the part of a segment between fractions a and b of its length. */
  private addPiece({ from, to }: Segment, a: number, b: number): void {
    if (this.count >= MAX_PIECES) return;
    const along = new Vector3(to.x - from.x, to.y - from.y, 0);
    const length = along.length() * (b - a);
    if (length === 0) return;
    const middle = new Vector3(from.x, from.y, 0).addScaledVector(along, (a + b) / 2);
    const turn = new Quaternion().setFromUnitVectors(UP, along.normalize());
    const size = new Vector3(this.radius, length, this.radius);
    this.setMatrixAt(this.count++, new Matrix4().compose(middle, turn, size));
  }
}
