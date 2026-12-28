import { ConeGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, type ColorRepresentation } from "three";

const HEAD = 1.7;

/** A vertical arrow standing on the axis. A negative height points it down. */
export class Arrow extends Group {
  private readonly material: MeshLambertMaterial;
  private readonly shaft: Mesh;
  private readonly head: Mesh;

  constructor(color: ColorRepresentation) {
    super();
    this.material = new MeshLambertMaterial({ color, transparent: true });
    this.shaft = new Mesh(new CylinderGeometry(0.32, 0.32, 1, 12), this.material);
    this.head = new Mesh(new ConeGeometry(0.85, 1, 16), this.material);
    this.add(this.shaft, this.head);
  }

  set(x: number, height: number, opacity = 1): void {
    const length = Math.abs(height);
    const head = Math.min(HEAD, length * 0.45);
    const shaft = length - head;
    this.shaft.scale.y = shaft;
    this.shaft.position.y = shaft / 2;
    this.head.scale.set(head / HEAD, head, head / HEAD);
    this.head.position.y = shaft + head / 2;
    this.position.x = x;
    this.rotation.z = height < 0 ? Math.PI : 0;
    this.material.opacity = opacity;
  }
}
