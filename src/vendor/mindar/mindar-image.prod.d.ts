interface Tensor {
  dispose(): void;
}

export class Controller {
  constructor(options: {
    inputWidth: number;
    inputHeight: number;
    maxTrack?: number;
    onUpdate?: (data: { type: string; worldMatrix?: number[] | null }) => void;
  });
  /** Camera matrix: focal length and image centre, in pixels. */
  projectionTransform: number[][];
  worker: Worker;
  tracker?: {
    featurePointsListT: Tensor[];
    imagePixelsListT: Tensor[];
    imagePropertiesListT: Tensor[];
  };
  addImageTargetsFromBuffer(buffer: ArrayBuffer): { dimensions: [number, number][] };
  dummyRun(input: HTMLVideoElement): void;
  processVideo(input: HTMLVideoElement): void;
  stopProcessVideo(): void;
}
