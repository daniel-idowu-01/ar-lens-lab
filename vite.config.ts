import basicSsl from "@vitejs/plugin-basic-ssl";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const stub = fileURLToPath(new URL("./src/vendor/mindar/node-only-stub.js", import.meta.url));

// "npm run dev:phone" uses HTTPS, because phone browsers only allow the camera
// on secure pages. The certificate is self-signed, hence the phone's warning.
export default defineConfig(({ mode }) => ({
  base: "./",
  // TensorFlow.js (inside MindAR) mentions these in code that only runs under Node.
  resolve: { alias: { "node-fetch": stub, util: stub, string_decoder: stub } },
  plugins: mode === "phone" ? [basicSsl()] : [],
}));
