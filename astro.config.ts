import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import { satteri } from "@astrojs/markdown-satteri";

const configuredOrigin = process.env.SITE_URL ?? "https://unberdavid.com";
let site: string;
try {
  const parsed = new URL(configuredOrigin);
  if (parsed.protocol !== "https:") throw new Error("SITE_URL must be an HTTPS origin");
  if (parsed.origin !== configuredOrigin.replace(/\/$/, "")) {
    throw new Error("SITE_URL must be an origin without a path");
  }
  site = parsed.origin;
} catch (error) {
  throw new Error(`Invalid SITE_URL: ${(error as Error).message}`);
}

const rawBase = process.env.BASE_PATH?.trim() || "/";
const base = rawBase === "/" ? "/" : `/${rawBase.replace(/^\/+|\/+$/g, "")}/`;

export default defineConfig({
  site,
  base,
  trailingSlash: "always",
  build: {
    format: "directory",
    // The strict CSP only allows external scripts from 'self'; never inline
    // generated scripts or stylesheets into HTML.
    inlineStylesheets: "never",
  },
  markdown: {
    syntaxHighlight: false,
    processor: satteri({ features: { smartPunctuation: false } }),
  },
  integrations: [mdx()],
  vite: {
    plugins: [tailwindcss()],
    build: {
      assetsInlineLimit: 0,
    },
  },
});
