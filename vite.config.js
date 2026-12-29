import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
  },
  preview: {
    port: Number(process.env.PORT) || 8080,
    host: '0.0.0.0',
    allowedHosts: true,
  },
  plugins: [
    {
      name: 'copy-glb-models',
      closeBundle() {
        const src = resolve('models');
        const dest = resolve('dist/models');
        if (existsSync(src)) {
          cpSync(src, dest, { recursive: true });
        }
      },
    },
  ],
});
