import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
 test: {
  environment: "node",
  include: ["src/tests/**/*.test.{ts,tsx}"],
  setupFiles: [fileURLToPath(new URL("./src/tests/setup.ts", import.meta.url))],
  reporters: "verbose",
},
});