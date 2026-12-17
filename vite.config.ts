import { defineConfig } from 'vite';
import path from 'node:path';
export default defineConfig(({ mode }) => ({
  base: './',
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  define: {
    __CAPTURE__: JSON.stringify(mode === 'capture'),
    __DEV_HOOKS__: JSON.stringify(mode === 'capture' || mode === 'development')
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
    rollupOptions: { output: { manualChunks: { three: ['three', 'three-mesh-bvh'] } } },
    sourcemap: false,
    cssCodeSplit: true
  },
  server: { port: 5173, strictPort: true }
}));
