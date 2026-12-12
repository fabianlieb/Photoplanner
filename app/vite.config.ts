/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// `npm run calibrate` replays past weather through the engine instead of running the test suite.
const isCalibrate = process.env.npm_lifecycle_event === 'calibrate';

export default defineConfig({
  // GitHub Pages serves the app from /<repo>/; set in CI via BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['apple-touch-icon.png', 'favicon-32.png'],
      manifest: {
        name: 'Photoplanner',
        short_name: 'Photoplanner',
        description: '3 photo shoots + Plan B for the weekend: the right spot, in the right light, with the right lens.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell offline; weather, plans, spots and gear live in IndexedDB (no runtime caching of API calls).
        globPatterns: ['**/*.{js,css,html,woff,woff2,png,svg,json}'],
        navigateFallback: 'index.html',
        // Generated calendar files are not app pages.
        navigateFallbackDenylist: [/\/calendar\/[^/]+\.ics$/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // The app writes .ics files into this cache (src/ui/files.ts); the service worker serves
            // them from a real same-origin URL so iOS offers «Add to Calendar».
            urlPattern: /\/calendar\/[^/]+\.ics$/,
            handler: 'CacheOnly',
            options: { cacheName: 'pp-ics' },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: isCalibrate ? ['src/**/*.calibrate.ts'] : ['src/**/*.test.ts'],
  },
});
