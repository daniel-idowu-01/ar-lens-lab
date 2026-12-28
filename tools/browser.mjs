// Runs an installed Chrome or Edge invisibly, so the card tool needs no extra downloads.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".svg": "image/svg+xml" };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Serves a folder to this computer only. */
export function serve(folder) {
  const root = resolve(folder);
  const server = createServer((request, response) => {
    const file = resolve(join(root, decodeURIComponent(new URL(request.url, "http://x").pathname)));
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    response.end(readFileSync(file));
  });
  return new Promise((done) => {
    server.listen(0, "127.0.0.1", () =>
      done({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }),
    );
  });
}

export async function openBrowser() {
  const program = CANDIDATES.find((path) => path && existsSync(path));
  if (!program) throw new Error("Chrome or Edge not found. Set CHROME_PATH to its full path.");
  const profile = mkdtempSync(join(tmpdir(), "lens-card-"));
  const child = spawn(
    program,
    ["--headless=new", "--no-first-run", "--enable-unsafe-swiftshader", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"],
    { stdio: "ignore" },
  );
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 75 && !existsSync(portFile); i++) await sleep(200);
  await sleep(200);
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl);
  await new Promise((done) => (socket.onopen = done));

  let lastId = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    const call = waiting.get(id);
    if (!call) return;
    waiting.delete(id);
    if (error) call.fail(new Error(error.message));
    else call.done(result);
  };
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      waiting.set(++lastId, { done, fail });
      socket.send(JSON.stringify({ id: lastId, method, params }));
    });
  const evaluate = async (expression) => {
    const reply = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (reply.exceptionDetails) {
      throw new Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text);
    }
    return reply.result.value;
  };

  return {
    send,
    evaluate,
    /** Opens a page and waits for it to set its title to "ready". */
    async goto(url) {
      await send("Page.navigate", { url });
      for (let i = 0; i < 100; i++) {
        await sleep(200);
        if ((await evaluate("document.title").catch(() => "")) === "ready") return;
      }
      throw new Error(`${url} did not become ready`);
    },
    close() {
      socket.close();
      child.kill();
    },
  };
}
