import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps the build portable: it works on GitHub Pages, Netlify,
// a subfolder, or even opened from a static host without extra config.
export default defineConfig({
  plugins: [react()],
  base: './',
});
