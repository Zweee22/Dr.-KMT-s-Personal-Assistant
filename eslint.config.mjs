import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Astryx theme files with a fixed, tool-owned format: generated declarations
    // (`astryx theme build`) and the descriptor, which must be a bare default export.
    "src/themes/**/*.d.ts",
    "src/themes/**/*.doc.mjs",
  ]),
]);

export default eslintConfig;
