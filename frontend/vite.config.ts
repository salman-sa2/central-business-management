import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    server: {
        host: "localhost",
        port: 5174,
        strictPort: true,
        proxy: {
            // نمرّر طلبات الواجهة إلى خادم ASP.NET.
            "/api": {
                target: "http://localhost:5201",
                changeOrigin: true,
            },
        },
    },
});