import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const config = [
  { ignores: [".next/**", "out/**", "next-env.d.ts", "public/uploads/**", ".agents/**", ".claude/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // Node strip-types test and seed scripts use CommonJS to load TypeScript directly.
  { files: ["tests/**/*.ts", "scripts/seed-sample-data.ts", "**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } }
];

export default config;
