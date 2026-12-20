import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The site reads results/*.json from the repository root at build time; nothing is fetched at run time.
export default defineConfig({
  plugins: [react()],
  server: { fs: { allow: ['..'] } },
  test: { environment: 'jsdom', include: ['src/**/*.test.{js,jsx}'] },
});
