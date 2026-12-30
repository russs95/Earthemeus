import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

const api = 'http://127.0.0.1:4180';

export default defineConfig({
  root: 'frontend',
  plugins: [vue()],
  build: { outDir: 'dist', emptyOutDir: true },
  server: {
    host: '127.0.0.1',
    // The API accepts requests from its own origin only, so development goes through this proxy.
    proxy: { '/api': { target: api, changeOrigin: true, headers: { origin: api } } },
  },
});
