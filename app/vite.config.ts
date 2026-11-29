import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  // The optional class server (../server) runs on port 8787; forward API calls to it during development.
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  preview: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any);
