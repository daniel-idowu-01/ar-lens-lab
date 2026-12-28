import type { Matrix4 } from "three";

/**
 * What the app needs from any card-tracking library. Only the file that
 * implements this knows about MindAR, so the library can be swapped.
 */
export interface CardTracker {
  /** Starts looking for the card. Rejects if tracking can't run on this device. */
  start(video: HTMLVideoElement, onPose: (pose: Matrix4 | null) => void): Promise<void>;
  /** Stops and frees everything. Safe to call at any time, even during start(). */
  stop(): void;
}

/*
 * About the pose: it converts positions on the card into positions in front of
 * the camera. Card positions are measured in pattern widths from the pattern's
 * centre: x to the right, y towards the top edge, z straight up off the paper.
 * Null means the card has been lost.
 */

/**
 * How strongly the phone's lens zooms: focal length divided by the longer side
 * of the picture. Browsers don't reveal the true value. This is typical for a
 * phone's main camera; if it is a little off, things look slightly too tall or
 * too short but stay in place on the card.
 */
export const CAMERA_FOCAL_RATIO = 0.78;
