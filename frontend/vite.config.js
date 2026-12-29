import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'CRI.MA. IMPIANTI S.R.L.',
        short_name: 'CRI.MA.',
        description: 'Gestione preventivi, libretti, Di.Co., rapporti e pratiche impianti',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#14532d',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Ogni schermata ha il suo indirizzo (core/useView.js).
        shortcuts: [
          { name: 'Nuovo preventivo', url: '/#/editor', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
          { name: 'Rapporto intervento', url: '/#/interventi', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
          { name: 'Calendario', url: '/#/calendar', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,wasm,css,html,svg,png,woff2,webmanifest}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // Nessun runtimeCaching: le chiamate Supabase restano solo-rete.
        navigateFallbackDenylist: [/^\/rest\//, /^\/auth\//, /supabase\.co/],
      },
    }),
  ],
  // Le prove di stampa aspettano fino a 3 s le immagini (che jsdom non carica): 5 s non bastano.
  test: { testTimeout: 15000, setupFiles: ['./src/test-setup.js'] },
})
