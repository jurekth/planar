import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ command, mode, isPreview }) => {
  const { FORGEJO_DEMO_TOKEN: demoToken } = loadEnv(mode, process.cwd(), "FORGEJO_");

  if (command === "serve" && !isPreview && !demoToken) {
    throw new Error("Missing FORGEJO_DEMO_TOKEN in .env. Run bun run seed, then restart bun run dev.");
  }

  return {
    plugins: [
      tanstackRouter({ target: "react", autoCodeSplitting: true }),
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      proxy: {
        "/api": {
          target: "http://localhost:3000",
          changeOrigin: true,
          configure(proxy) {
            proxy.on("proxyReq", (proxyReq) => {
              // Only the dev server sees the token; override any incoming auth.
              proxyReq.setHeader("Authorization", `token ${demoToken}`);
            });
          },
        },
      },
    },
    // Vite preview normally inherits server.proxy; this auth is dev-only.
    preview: { proxy: {} },
  };
});
