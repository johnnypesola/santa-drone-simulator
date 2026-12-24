import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so that the build also works from a subfolder, such as GitHub Pages.
  base: './',
  build: {
    // Three.js alone is larger than Vite's default warning limit.
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/unit/setup.ts'],
  },
});
