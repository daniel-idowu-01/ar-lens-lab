import type { Mode } from "./modes/mode";
import { openCamera } from "./tracking/camera";
import { byId, setUpControls } from "./ui/controls";
import { download, Problem } from "./ui/problem";

type Screen = "home" | "permission" | "lab";

const stage = byId("stage");
const hint = byId("hint");
const problem = byId("problem");

/** How long to look for the card before suggesting how to hold the phone. */
const TIP_AFTER_MS = 6000;

let mode: Mode | null = null;
let closeCurrent: (() => void) | null = null;
let tipTimer = 0;
let visit = 0; // goes up whenever the student moves on, so late results can be ignored

const controls = setUpControls(refresh);

function refresh(): void {
  if (mode) controls.show(mode.update(controls.settings()));
}

function show(screen: Screen): void {
  for (const id of ["home", "permission", "lab"] as const) byId(id).hidden = id !== screen;
}

/** Shows a message above the buttons on the first or the permission screen. */
function showProblem(screen: "home" | "permission", error: unknown, otherwise: string): void {
  console.error(error);
  problem.textContent = error instanceof Problem ? error.message : otherwise;
  problem.hidden = false;
  const page = byId(screen);
  page.insertBefore(problem, page.querySelector("button"));
}

function goTo(screen: Screen): number {
  closeCurrent?.();
  closeCurrent = null;
  mode = null;
  clearTimeout(tipTimer);
  problem.hidden = true;
  show(screen);
  return ++visit;
}

async function openPreview(): Promise<void> {
  const thisVisit = goTo("lab");
  hint.hidden = true;
  try {
    // Loaded on demand, so the first screen appears quickly on a slow connection.
    const { startPreview } = await download(() => import("./modes/preview"));
    if (thisVisit !== visit) return;
    mode = startPreview(stage);
    closeCurrent = mode.dispose;
    refresh();
  } catch (error) {
    if (thisVisit !== visit) return;
    goTo("home");
    showProblem("home", error, "The 3D view could not start. Reload, or try an up-to-date Chrome or Safari.");
  }
}

async function openAr(): Promise<void> {
  const thisVisit = goTo("permission");
  const fail = (error: unknown) => {
    if (thisVisit !== visit) return;
    goTo("permission");
    showProblem(
      "permission",
      error,
      "Card tracking doesn't work on this phone or browser. You can still use the 3D preview.",
    );
  };
  try {
    const stream = await openCamera();
    const stopStream = () => stream.getTracks().forEach((track) => track.stop());
    if (thisVisit !== visit) return stopStream();
    closeCurrent = stopStream;

    show("lab");
    setHint("Getting ready…");
    const { startAr } = await loadAr();
    if (thisVisit !== visit) return;
    const lost = () => {
      setHint("Point your camera at the card");
      tipTimer = window.setTimeout(
        () => setHint("Point your camera at the card", "Hold the phone above it, so the card fills most of the screen's width."),
        TIP_AFTER_MS,
      );
    };
    mode = startAr(stage, stream, {
      onReady: lost,
      onCardFound() {
        clearTimeout(tipTimer);
        hint.hidden = true;
      },
      onCardLost: lost,
      onError: fail,
    });
    closeCurrent = mode.dispose;
    refresh();
  } catch (error) {
    fail(error);
  }
}

const loadAr = () => download(() => import("./modes/ar"));

function setHint(text: string, tip = ""): void {
  clearTimeout(tipTimer);
  hint.textContent = text;
  if (tip) {
    const small = document.createElement("small");
    small.textContent = tip;
    hint.append(small);
  }
  hint.hidden = false;
}

byId("start").addEventListener("click", () => {
  goTo("permission");
  // Start downloading while the student reads. If it fails, openAr() reports it.
  loadAr().then((ar) => ar.loadTarget()).catch(() => {});
});
byId("allow").addEventListener("click", () => void openAr());
for (const button of document.querySelectorAll(".open-preview")) {
  button.addEventListener("click", () => void openPreview());
}
for (const button of document.querySelectorAll(".go-home")) {
  button.addEventListener("click", () => goTo("home"));
}
