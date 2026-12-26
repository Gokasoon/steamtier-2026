import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import netlify from "@netlify/vite-plugin";

export default defineConfig(({ command, mode }) => {
  if (command === "serve") {
    const env = loadEnv(mode, ".", "");
    const nodeProcess = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process;
    if (nodeProcess) {
      for (const [key, value] of Object.entries(env)) {
        if (nodeProcess.env[key] === undefined) {
          nodeProcess.env[key] = value;
        }
      }
    }
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      netlify({
        edgeFunctions: { enabled: false },
      }),
    ],
  };
});
