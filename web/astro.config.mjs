// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// URL del servicio local (backend Express). El navegador nunca habla directo con la TV:
// Astro/Vite reenvía /api y /ws al backend, así funciona igual desde el celular.
const API = process.env.HUB_API_URL ?? 'http://localhost:4000';

export default defineConfig({
  // Dirección pública (para la vista previa al compartir el link en WhatsApp, iMessage, etc.).
  site: process.env.PUBLIC_SITE_URL ?? 'https://control-abraham.vercel.app',
  integrations: [react()],
  devToolbar: { enabled: false },
  server: { host: true, port: 4321 },
  vite: {
    plugins: [tailwindcss()],
    server: {
      allowedHosts: true,
      proxy: {
        '/api': { target: API, changeOrigin: true },
        '/ws': { target: API.replace(/^http/, 'ws'), ws: true },
      },
    },
  },
});
