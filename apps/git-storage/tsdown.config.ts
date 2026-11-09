import { defineConfig } from "tsdown";

export default defineConfig({
  entry: "./src/index.ts",
  format: "esm",
  outDir: "./dist",
  clean: true,
  platform: "node",
  target: "node24",
  // Internal packages export source. Bundle their implementation dependencies;
  // the server's declared runtime dependencies remain external.
  deps: { alwaysBundle: [/^@newfront\//], onlyBundle: false },
});
