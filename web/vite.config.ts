/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "ACCORD_DEV_");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: "127.0.0.1",
      port: 5173,
      allowedHosts: env.ACCORD_DEV_HOST ? [env.ACCORD_DEV_HOST] : [],
      proxy: { "/api": env.ACCORD_DEV_API_ORIGIN || "http://127.0.0.1:8787" },
    },
    test: { environment: "jsdom" },
  };
});
