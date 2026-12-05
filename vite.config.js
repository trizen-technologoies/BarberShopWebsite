import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths let the built site run from any host or sub-folder.
  base: './',
  server: { port: 5176, strictPort: false },
  preview: { port: 4176, strictPort: false },
  build: {
    // The map library (about 1 MB) is its own chunk, loaded only as the Visit section nears.
    chunkSizeWarningLimit: 1200,
    // Two pages: the shop's website, and the owner's side it links to after a booking.
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        owner: resolve(import.meta.dirname, 'owner.html'),
      },
    },
  },
});
