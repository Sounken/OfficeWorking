import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const partage = { '@shared': resolve('src/shared') }

export default defineConfig({
  main: { resolve: { alias: partage } },
  preload: { resolve: { alias: partage } },
  renderer: {
    resolve: {
      alias: { ...partage, '@renderer': resolve('src/renderer/src') }
    },
    plugins: [react(), tailwindcss()]
  }
})
