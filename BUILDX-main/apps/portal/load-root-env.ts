import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";

/**
 * Monorepo: one .env.local at the repo root. Next has already called loadEnvConfig for the
 * app dir (and caches the result), so force a reload against the root.
 */
loadEnvConfig(
  resolve(process.cwd(), "../.."),
  process.env.NODE_ENV !== "production",
  console,
  true,
);
