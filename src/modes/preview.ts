import { BoxGeometry, Color, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { LensScene } from "../scene/lensScene";
import { AREA, AXIS_HEIGHT, CARD_MM, CARD_PATTERN_WIDTH } from "../settings";
import type { Mode } from "./mode";

const VIEW_DIRECTION = new Vector3(0.22, 0.28, 1).normalize();

/** The experiment without a camera feed: drag to look around, pinch or scroll to zoom. */
export function startPreview(stage: HTMLElement): Mode {
  const renderer = new WebGLRenderer({ antialias: true });
  // Very sharp phone screens cost a lot of drawing for little visible gain.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const labels = new CSS2DRenderer();
  labels.domElement.style.pointerEvents = "none";
  stage.append(renderer.domElement, labels.domElement);

  const scene = new Scene();
  scene.background = new Color("#0f1b2d");
  const lens = new LensScene();
  // Stand-in for the printed A5 card, at the size it will have in AR.
  const mm = CARD_PATTERN_WIDTH / CARD_MM.patternWidth;
  const card = new Mesh(
    new BoxGeometry(CARD_MM.width * mm, 0.3, CARD_MM.height * mm),
    new MeshLambertMaterial({ color: "#3a5170" }),
  );
  card.position.y = -0.15;
  scene.add(lens, card);

  const camera = new PerspectiveCamera(35, 1, 1, 1000);
  const target = new Vector3(0, AXIS_HEIGHT - 3, 0);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI / 2; // never look from under the desk

  // Draw only when something changes, to save battery.
  let frame = 0;
  const requestDraw = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      renderer.render(scene, camera);
      labels.render(scene, camera);
    });
  };
  controls.addEventListener("change", requestDraw);

  let fitted = 0; // the distance at which everything just fits
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height);
    labels.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Stand far enough back for the whole experiment to fit, in either direction.
    const halfView = Math.tan((camera.fov * Math.PI) / 360);
    const distance = Math.max((AREA.maxX + 2) / (halfView * camera.aspect), (AXIS_HEIGHT + 7) / halfView) + 8;
    // Turning the phone must not undo the angle and zoom the student has chosen.
    const zoom = fitted === 0 ? 1 : camera.position.distanceTo(target) / fitted;
    const direction = fitted === 0 ? VIEW_DIRECTION : camera.position.clone().sub(target).normalize();
    fitted = distance;
    controls.minDistance = distance * 0.35;
    controls.maxDistance = distance * 1.5;
    camera.position.copy(target).addScaledVector(direction, distance * zoom);
    controls.update();
    requestDraw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  return {
    update(settings) {
      const diagram = lens.update(settings);
      requestDraw();
      return diagram;
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      lens.dispose();
      card.geometry.dispose();
      card.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // phones allow only a few 3D contexts at once
      stage.replaceChildren();
    },
  };
}
