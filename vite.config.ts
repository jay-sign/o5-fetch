import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

const ANTIGRAVITY_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Antigravity/9.9.9 Chrome/138.0.7204.235 Electron/37.3.1 Safari/537.36";

function createCloudCodeProxy() {
  return {
    "/api/cloudcode": {
      target: "https://daily-cloudcode-pa.sandbox.googleapis.com",
      changeOrigin: true,
      rewrite: (reqPath: string) => reqPath.replace(/^\/api\/cloudcode/, "/v1internal"),
      configure: (proxy: { on: (event: string, cb: (proxyReq: { setHeader: (k: string, v: string) => void }) => void) => void }) => {
        proxy.on("proxyReq", (proxyReq) => {
          proxyReq.setHeader("User-Agent", ANTIGRAVITY_USER_AGENT);
        });
      },
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    proxy: createCloudCodeProxy(),
  },
  preview: {
    proxy: createCloudCodeProxy(),
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
