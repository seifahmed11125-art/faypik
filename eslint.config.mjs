import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(["public/modnet-assets/**", "backups/modnet-review/**", ".next/**", ".next-dev/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
