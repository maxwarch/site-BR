import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

function readPort(fallback) {
  if (process.env.PORT) return Number(process.env.PORT);
  try {
    const match = fs.readFileSync('.env', 'utf-8').match(/^PORT=(\d+)/m);
    if (match) return Number(match[1]);
  } catch {}
  return fallback;
}

export default defineConfig({
  site: 'https://www.bassin-rond.net',
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  server: {
    host: '127.0.0.1',
    port: readPort(4323),
  },
  vite: {
    server: {
      strictPort: true,
    },
  },
});
