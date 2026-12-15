// Flat config for Next.js apps (core-web-vitals + TypeScript + team boundaries).
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";
import { boundaryRules } from "./base.js";

export default [
  { ignores: ["**/.next/**", "**/node_modules/**", "next-env.d.ts"] },
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      ...boundaryRules,
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  prettier,
];
