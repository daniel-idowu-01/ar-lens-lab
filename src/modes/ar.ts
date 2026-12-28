import {
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from "three";
import { CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { LensScene } from "../scene/lensScene";
import { CARD_MM, CARD_PATTERN_WIDTH } from "../settings";
import { CAMERA_FOCAL_RATIO } from "../tracking/cardTracker";
import { MindarTracker } from "../tracking/mindarTracker";
import { download, Problem } from "../ui/problem";
import type { Mode } from "./mode";

const TARGET_URL = `${import.meta.env.BASE_URL}targets/card.mind`;

let target: Promise<ArrayBuffer> | null = null;

/** Downloads the tracking file once, then reuses it. Call early to save waiting later. */
export function loadTarget(): Promise<ArrayBuffer> {
  target ??= download(async () => {
    const response = await fetch(TARGET_URL);
    if (!response.ok) throw new Error(`Tracking file: HTTP ${response.status}`);
    return response.arrayBuffer();
  }).catch((error: unknown) => {
    target = null; // allow another try
    throw error;
  });
  return target;
}

export interface ArEvents {
  /** Tracking is running and looking for the card. */
  onReady(): void;
  onCardFound(): void;
  onCardLost(): void;
  onError(error: unknown): void;
}

/**
 * Shows the camera picture with 3D drawn on top. Owns the camera stream from
 * here on: dispose() always switches the camera off.
 */
export function startAr(stage: HTMLElement, stream: MediaStream, events: ArEvents): Mode {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true; // otherwise iPhones open the video full screen
  video.className = "camera";
  video.srcObject = stream;

  const renderer = new WebGLRenderer({ antialias: true, alpha: true }); // see-through background
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const labels = new CSS2DRenderer();
  labels.domElement.style.pointerEvents = "none";
  stage.append(video, renderer.domElement, labels.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.05, 50); // 1 unit = 1 pattern width

  // The tracker moves this group so that it sits on the card.
  const anchor = new Group();
  anchor.matrixAutoUpdate = false;
  anchor.visible = false;
  scene.add(anchor);

  // Inside it, switch to the lens scene's directions and size: y is up, away from the desk.
  const desk = new Group();
  desk.rotation.x = Math.PI / 2;
  desk.scale.setScalar(1 / CARD_PATTERN_WIDTH);
  anchor.add(desk);
  const lens = new LensScene();
  const mat = makeMat();
  desk.add(mat, lens);

  // The tracker reports fewer positions than the screen has refreshes, so drawing
  // only after a change saves battery and leaves more time for tracking.
  let changed = true;

  /** Matches the 3D camera to the real one, allowing for the cropped video edges. */
  const fit = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    const { videoWidth, videoHeight } = video;
    if (!width || !height || !videoWidth || !videoHeight) return;
    const zoom = Math.max(width / videoWidth, height / videoHeight); // "object-fit: cover"
    const focal = CAMERA_FOCAL_RATIO * Math.max(videoWidth, videoHeight) * zoom;
    camera.fov = (2 * Math.atan(height / 2 / focal) * 180) / Math.PI;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    changed = true;
    renderer.setSize(width, height);
    labels.setSize(width, height);
  };
  const observer = new ResizeObserver(fit);
  observer.observe(stage);

  let tracker: MindarTracker | null = null;
  let trackedShape = "";
  let disposed = false;

  const showCard = (visible: boolean) => {
    if (anchor.visible === visible) return;
    anchor.visible = visible;
    changed = true;
    if (visible) events.onCardFound();
    else events.onCardLost();
  };

  // Turning the phone swaps the video's width and height, so tracking starts afresh.
  const track = async () => {
    fit();
    const shape = `${video.videoWidth}x${video.videoHeight}`;
    if (disposed || !video.videoWidth || shape === trackedShape) return;
    trackedShape = shape;
    tracker?.stop();
    showCard(false);
    const current = new MindarTracker(loadTarget);
    tracker = current;
    try {
      await current.start(video, (pose) => {
        if (current !== tracker) return;
        if (pose) {
          anchor.matrix.copy(pose);
          anchor.matrixWorldNeedsUpdate = true;
          changed = true;
        }
        showCard(pose !== null);
      });
      if (!disposed && current === tracker) events.onReady();
    } catch (error) {
      current.stop();
      if (!disposed && current === tracker) events.onError(error);
    }
  };
  video.addEventListener("resize", track);
  video.play().then(track, (error) => {
    if (!disposed) events.onError(error);
  });

  const fail = (message: string) => {
    if (!disposed) events.onError(new Problem(message));
  };
  // For example, a phone call can take the camera away.
  const cameraEnded = () => fail("The camera stopped. Tap the button to start it again.");
  for (const cameraTrack of stream.getTracks()) cameraTrack.addEventListener("ended", cameraEnded);
  renderer.domElement.addEventListener("webglcontextlost", () =>
    fail("The phone ran short of graphics memory. Close other tabs or apps, then try again."),
  );

  // Phones pause the video when the student switches apps; carry on when they return.
  const wakeLock = keepScreenOn();
  const returned = () => {
    if (document.visibilityState !== "visible") return;
    video.play().catch(() => cameraEnded());
    wakeLock.renew();
  };
  document.addEventListener("visibilitychange", returned);

  renderer.setAnimationLoop(() => {
    if (!changed) return;
    changed = false;
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });

  return {
    update(settings) {
      changed = true;
      return lens.update(settings);
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      video.removeEventListener("resize", track);
      document.removeEventListener("visibilitychange", returned);
      wakeLock.release();
      tracker?.stop();
      for (const cameraTrack of stream.getTracks()) cameraTrack.stop();
      video.srcObject = null;
      lens.dispose();
      mat.geometry.dispose();
      mat.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      stage.replaceChildren();
    },
  };
}

/** Stops the screen dimming while the student watches. Not every browser allows it. */
function keepScreenOn(): { renew(): void; release(): void } {
  let lock: WakeLockSentinel | null = null;
  let released = false;
  const renew = async () => {
    try {
      const next = await navigator.wakeLock.request("screen");
      if (released) await next.release();
      else lock = next;
    } catch {
      // Not supported or not allowed just now: the screen simply dims as usual.
    }
  };
  void renew();
  return {
    renew: () => void renew(),
    release() {
      released = true;
      void lock?.release();
    },
  };
}

/** A dark tint over the card's busy pattern, so the experiment stands out from it. */
function makeMat() {
  const mat = new Mesh(
    new PlaneGeometry(CARD_PATTERN_WIDTH, (CARD_PATTERN_WIDTH * CARD_MM.patternHeight) / CARD_MM.patternWidth),
    new MeshBasicMaterial({ color: "#0b1524", transparent: true, opacity: 0.68, depthWrite: false }),
  );
  mat.rotation.x = -Math.PI / 2; // lie flat
  mat.renderOrder = -1; // drawn before everything else see-through
  return mat;
}
