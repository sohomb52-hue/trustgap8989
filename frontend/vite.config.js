import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@trustgap/embed': path.resolve(__dirname, '../packages/trustgap-embed/src/index.js'),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
});
