import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "tsup";

const root = path.dirname(fileURLToPath(import.meta.url));
const coreSrc = path.join(root, "packages/core/src");
const cliRoot = path.join(root, "packages/cli");

export default defineConfig({
  entry: {
    cli: "packages/cli/bin/cli.ts",
  },
  format: ["esm"],
  target: "node20",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  external: ["playwright", "@inquirer/prompts"],
  esbuildOptions(options) {
    options.banner = {
      js: "#!/usr/bin/env node",
    };
    options.alias = {
      "@zamdevio/gform-core": coreSrc,
    };
  },
});
