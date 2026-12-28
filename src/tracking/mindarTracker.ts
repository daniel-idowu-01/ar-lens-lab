import { Matrix4, Vector3 } from "three";
import { Controller } from "../vendor/mindar/mindar-image.prod.js";
import { CAMERA_FOCAL_RATIO, type CardTracker } from "./cardTracker";

/**
 * Longest side of the picture given to the tracker. The student sees the full
 * camera picture; tracking a smaller copy is much less work for the phone.
 */
const TRACKING_SIZE = 640;

export class MindarTracker implements CardTracker {
  private controller: Controller | null = null;
  private looping = false;
  private stopped = false;

  /** @param loadTarget gets the contents of the card's tracking file */
  constructor(private readonly loadTarget: () => Promise<ArrayBuffer>) {}

  async start(video: HTMLVideoElement, onPose: (pose: Matrix4 | null) => void): Promise<void> {
    const target = await this.loadTarget();
    if (this.stopped) return;

    const longest = Math.max(video.videoWidth, video.videoHeight);
    const width = Math.round((video.videoWidth * TRACKING_SIZE) / longest);
    const height = Math.round((video.videoHeight * TRACKING_SIZE) / longest);
    // MindAR copies the video at the size in these attributes. CSS sets the size on screen.
    video.width = width;
    video.height = height;

    // Convert MindAR's units (pixels, from the pattern's corner) to ours (pattern
    // widths, from its centre). Filled in below, once the card's size is known.
    const fromCentre = new Matrix4();
    const toWidths = new Matrix4();
    const controller = new Controller({
      inputWidth: width,
      inputHeight: height,
      maxTrack: 1,
      onUpdate: ({ type, worldMatrix }) => {
        if (type === "processDone") {
          if (this.stopped) this.free(); // the last frame has finished
        } else if (!this.stopped) {
          onPose(
            worldMatrix
              ? new Matrix4().fromArray(worldMatrix).multiply(fromCentre).premultiply(toWidths)
              : null,
          );
        }
      },
    });
    this.controller = controller;

    // MindAR assumes every camera has the same vertical angle, which is wrong for
    // a phone held upright. Replace its guess before it is passed on.
    const focal = CAMERA_FOCAL_RATIO * TRACKING_SIZE;
    controller.projectionTransform = [
      [focal, 0, width / 2],
      [0, focal, height / 2],
      [0, 0, 1],
    ];

    const [dimensions] = controller.addImageTargetsFromBuffer(target).dimensions;
    if (!dimensions) throw new Error("The tracking file has no card in it");
    const [cardWidth, cardHeight] = dimensions;
    fromCentre
      .makeTranslation(cardWidth / 2, cardHeight / 2, 0)
      .scale(new Vector3(cardWidth, cardWidth, cardWidth));
    toWidths.makeScale(1 / cardWidth, 1 / cardWidth, 1 / cardWidth);

    // Prepares the graphics chip. If this phone can't run the tracker, it throws here.
    controller.dummyRun(video);
    controller.processVideo(video);
    this.looping = true;
  }

  stop(): void {
    this.stopped = true;
    this.controller?.stopProcessVideo();
    // If a frame is still being processed, wait for it: see "processDone" above.
    if (!this.looping) this.free();
  }

  /** MindAR has no complete clean-up of its own, so release what it holds. */
  private free(): void {
    const { controller } = this;
    if (!controller) return;
    this.controller = null;
    controller.worker.terminate();
    const { tracker } = controller;
    if (!tracker) return;
    for (const list of [tracker.featurePointsListT, tracker.imagePixelsListT, tracker.imagePropertiesListT]) {
      for (const tensor of list) tensor.dispose();
    }
  }
}
