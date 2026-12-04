import { defineConfig, type Plugin } from "vite";
import preact from "@preact/preset-vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Build modes:
//   web     (default)  – static site / PWA, strict CSP, no network access at all
//   single             – one self-contained HTML file that works offline from disk
//   tauri              – desktop app; CSP is set by Tauri (tauri.conf.json)
const CSP_BASE = [
  "default-src 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
];

function htmlInject(mode: string): Plugin {
  return {
    name: "3ncrypted-html",
    transformIndexHtml(html, ctx) {
      if (ctx.server) return html.replace("<!--CSP-->", "").replace("<!--MANIFEST-->", "");
      let csp = "";
      if (mode === "single") {
        csp = [...CSP_BASE, "script-src 'unsafe-inline'", "manifest-src 'none'"].join("; ");
      } else if (mode !== "tauri") {
        csp = [...CSP_BASE, "script-src 'self'", "worker-src 'self'", "manifest-src 'self'"].join("; ");
      }
      const cspTag = csp ? `<meta http-equiv="Content-Security-Policy" content="${csp}" />` : "";
      const manifest =
        mode === "web" || mode === "production" ? `<link rel="manifest" href="./manifest.webmanifest" />` : "";
      let out = html.replace("<!--CSP-->", cspTag).replace("<!--MANIFEST-->", manifest);
      if (mode === "single") {
        // favicon inline so the single file has no external references
        out = out.replace(
          /<link rel="icon"[^>]*>/,
          `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ICON_SVG)}" />`,
        );
      }
      return out;
    },
  };
}

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0d1014"/><path d="M20 28v-6a12 12 0 0 1 24 0v6" fill="none" stroke="#5eead4" stroke-width="5" stroke-linecap="round"/><rect x="14" y="28" width="36" height="26" rx="6" fill="#5eead4"/><text x="32" y="48" font-family="monospace" font-size="16" font-weight="700" text-anchor="middle" fill="#0d1014">3</text></svg>`;

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [preact(), htmlInject(mode), ...(mode === "single" ? [viteSingleFile()] : [])],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? "0.0.0"),
    __BUILD_MODE__: JSON.stringify(mode),
  },
  build: {
    outDir: mode === "single" ? "dist-single" : "dist",
    target: "es2022",
    sourcemap: false,
    emptyOutDir: true,
    copyPublicDir: mode !== "single",
  },
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  envPrefix: ["VITE_", "TAURI_ENV_"],
}));
