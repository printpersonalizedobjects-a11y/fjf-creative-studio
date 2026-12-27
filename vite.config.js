
import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        home: resolve(process.cwd(), "index.html"),
        photography: resolve(process.cwd(), "photography.html"),
        store: resolve(process.cwd(), "store.html"),
        adminBookings: resolve(process.cwd(), "admin-bookings.html"),
      },
    },
  },
});
