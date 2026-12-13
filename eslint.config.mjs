import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const __dirname = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: __dirname });

/**
 * Code checks for the website (src/). Run with `npm run lint`.
 * They do not block a deploy (next.config.ts sets eslint.ignoreDuringBuilds).
 */
const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      ".next/**",
      "out/**",
      "node_modules/**",
      "public/**",
      "scripts/**",
      "workers/**",
      "design-export/**",
      "activity-miniapp/**",
      "assets/**",
      "VOSviewer/**",
      ".nodetoy-tmp/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
