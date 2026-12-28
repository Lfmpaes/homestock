import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "out/**", "next-env.d.ts", "public/uploads/**", ".agents/**", ".claude/**"] },
  ...nextVitals,
  ...nextTypescript,
  // The view switch writes a browser cookie from its click handler.
  { files: ["components/InventoryViewSwitch.tsx"], rules: { "react-hooks/immutability": "off" } },
  // Read the local theme after hydration so the first render matches the server.
  { files: ["components/ThemeSettings.tsx"], rules: { "react-hooks/set-state-in-effect": "off" } },
  // Node strip-types test and seed scripts use CommonJS to load TypeScript directly.
  { files: ["tests/**/*.ts", "scripts/seed-sample-data.ts", "**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } }
];

export default config;
