import { existsSync } from 'fs'
import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const partage = { '@shared': resolve('src/shared') }

// Les réglages locaux (adresse du dépôt des versions) vivent dans `local.env`, ignoré par Git.
// Une variable déjà posée dans l'environnement garde la priorité.
if (existsSync('local.env')) process.loadEnvFile('local.env')

export default defineConfig({
  main: {
    resolve: { alias: partage },
    // Sans adresse, la construction réussit et l'application ne cherche aucune mise à jour.
    define: { __DEPOT_MAJ__: JSON.stringify(process.env['OFFICEWORKING_MAJ_DEPOT'] ?? '') }
  },
  preload: { resolve: { alias: partage } },
  renderer: {
    resolve: {
      alias: { ...partage, '@renderer': resolve('src/renderer/src') }
    },
    plugins: [react(), tailwindcss()]
  }
})
