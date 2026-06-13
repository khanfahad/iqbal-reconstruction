import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig(async ({ command }) => {
  // PORT is only needed when running the dev/preview server, not during build
  let port: number | undefined;
  if (command === "serve") {
    const rawPort = process.env.PORT;
    if (!rawPort) throw new Error("PORT environment variable is required for the dev server.");
    port = Number(rawPort);
    if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT value: "${rawPort}"`);
  }

  // BASE_PATH defaults to "/" — override for GitHub Pages or other subpath hosting
  const basePath = process.env.BASE_PATH ?? "/";

  const isReplit = process.env.REPL_ID !== undefined;
  const isDev = process.env.NODE_ENV !== "production";

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      ...(isDev && isReplit
        ? [
            (await import("@replit/vite-plugin-runtime-error-modal")).default(),
            await import("@replit/vite-plugin-cartographer").then((m) =>
              m.cartographer({ root: path.resolve(import.meta.dirname, "..") })
            ),
            await import("@replit/vite-plugin-dev-banner").then((m) => m.devBanner()),
          ]
        : []),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "src"),
        "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
      },
      dedupe: ["react", "react-dom"],
    },
    root: path.resolve(import.meta.dirname),
    build: {
      outDir: path.resolve(import.meta.dirname, "dist/public"),
      emptyOutDir: true,
    },
    server: port
      ? { port, strictPort: true, host: "0.0.0.0", allowedHosts: true, fs: { strict: true } }
      : {},
    preview: {
      port: port ?? 4173,
      host: "0.0.0.0",
      allowedHosts: true,
    },
  };
});
