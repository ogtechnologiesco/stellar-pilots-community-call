import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        survey: resolve(__dirname, "survey/index.html"),
        results: resolve(__dirname, "results/index.html"),
        calendar: resolve(__dirname, "calendar/index.html"),
        agenda: resolve(__dirname, "agenda/index.html"),
        minutes: resolve(__dirname, "minutes/index.html"),
        profile: resolve(__dirname, "profile/index.html"),
      },
    },
  },
});
