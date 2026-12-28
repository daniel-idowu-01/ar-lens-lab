// Runs Vitest from the folder's true path.
// VS Code on Windows can open a folder as "c:\..." while Node resolves files as
// "C:\...". Vitest then gets loaded twice and crashes before any test starts.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";

const { status } = spawnSync(
  process.execPath,
  ["node_modules/vitest/vitest.mjs", ...process.argv.slice(2)],
  { cwd: realpathSync.native(process.cwd()), stdio: "inherit" },
);
process.exit(status ?? 1);
