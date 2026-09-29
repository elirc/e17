import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    globals: true,
    setupFiles: [path.resolve(__dirname, "src/test/setup.ts")],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
    },
  },
});
