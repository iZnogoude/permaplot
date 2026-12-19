import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'
import { construireCsp } from './scripts/csp.mjs'
import { moduleLicences } from './scripts/module-licences.mjs'

const { destinations } = JSON.parse(readFileSync(new URL('./src/data/destinations-reseau.json', import.meta.url), 'utf8'))

// CSP posée dans le HTML du build seulement (le serveur de développement a besoin de
// scripts en ligne pour le rechargement à chaud). GitHub Pages ne permet pas d'en-têtes.
const csp = {
  name: 'potager-csp',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    attrs: { 'http-equiv': 'Content-Security-Policy', content: construireCsp(destinations) },
    injectTo: 'head-prepend',
  }],
}

export default defineConfig({
  base: '/permaplot/',
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.js'],
    testTimeout: 15000, // whole pages checked with axe: close to the default 5 s on a busy machine
  },
  plugins: [
    react(),
    csp,
    moduleLicences(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      workbox: {
        // l'application doit se charger entièrement sans réseau : on met tout en cache
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        navigateFallback: '/permaplot/index.html',
      },
      manifest: {
        name: 'Permaplot',
        short_name: 'Permaplot',
        description: 'Concevoir et suivre un potager en permaculture, hors ligne.',
        lang: 'fr',
        start_url: '/permaplot/',
        scope: '/permaplot/',
        theme_color: '#2d5a27',
        background_color: '#1a1f1a',
        display: 'standalone',
        icons: [
          { src: '/permaplot/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/permaplot/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/permaplot/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/permaplot/favicon.svg', sizes: 'any', type: 'image/svg+xml' }
        ]
      }
    })
  ]
})
