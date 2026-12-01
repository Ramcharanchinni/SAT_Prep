import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Relative asset paths, so the built site works from any folder on a host.
  base: './',
  // KaTeX, which typesets the maths, is most of the script. It is needed on the first test screen, so it is not split off.
  build: { chunkSizeWarningLimit: 700 },
  test: { environment: 'node', include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'] },
} as any);
