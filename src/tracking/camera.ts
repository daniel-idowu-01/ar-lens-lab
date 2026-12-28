import { Problem } from "../ui/problem";

/** Asks for the back camera. The picture is only ever used inside this page. */
export async function openCamera(): Promise<MediaStream> {
  if (!window.isSecureContext) {
    throw new Problem("The camera only works on a secure page. Check that the address starts with https://");
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Problem(
      "This browser can't use the camera. If you opened this page inside another app, such as WhatsApp, open it in Chrome or Safari instead.",
    );
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    });
  } catch (error) {
    throw new Problem(explain(error instanceof DOMException ? error.name : ""), { cause: error });
  }
}

function explain(name: string): string {
  switch (name) {
    case "NotAllowedError":
      return `Camera access is blocked. ${howToAllow()} Then reload this page.`;
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera was found on this device. You can still use the 3D preview.";
    case "NotReadableError":
      return "The camera is busy. Close other apps that use it, then try again.";
    default:
      return "The camera could not start. Reload the page and try again.";
  }
}

function howToAllow(): string {
  if (/iPhone|iPad/.test(navigator.userAgent)) {
    return "In Safari, tap the page menu beside the address, choose Website Settings, and set Camera to Allow.";
  }
  if (/Android/.test(navigator.userAgent)) {
    return "Tap the icon to the left of the address, choose Permissions, and allow the camera.";
  }
  return "Allow the camera for this site in your browser's settings.";
}
