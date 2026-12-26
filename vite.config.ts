import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './', // funciona em usuario.github.io/qualquer-repositorio/
  plugins: [react(), tailwind(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['icon.svg', 'icon-192.png'],
    workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] },
    manifest: {
      name: 'Vitalog', short_name: 'Vitalog', lang: 'pt-BR', description: 'Treinos, alimentação e saldo calórico',
      start_url: './', scope: './', display: 'standalone', background_color: '#101413', theme_color: '#0b6b4f',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
  })],
  test: { include: ['src/**/*.test.ts'] },
})
