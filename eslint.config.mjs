import { defineConfig } from 'eslint/config'
import tseslint from '@electron-toolkit/eslint-config-ts'
import eslintConfigPrettier from '@electron-toolkit/eslint-config-prettier'
import eslintPluginReact from 'eslint-plugin-react'
import eslintPluginReactHooks from 'eslint-plugin-react-hooks'
import eslintPluginReactRefresh from 'eslint-plugin-react-refresh'

export default defineConfig(
  // `.claude` : les copies de travail des sous-agents, hors du dépôt.
  {
    // Les projets de départ et les solutions des tâches du banc sont des données d'essai, avec
    // des défauts voulus : l'agent les reprend, le linter du dépôt ne les juge pas.
    ignores: [
      '**/node_modules',
      '**/dist',
      '**/out',
      '**/out-*',
      '.claude',
      'scripts/banc-equipe/taches/*/depart',
      'scripts/banc-equipe/taches/*/solution'
    ]
  },
  tseslint.configs.recommended,
  eslintPluginReact.configs.flat.recommended,
  eslintPluginReact.configs.flat['jsx-runtime'],
  {
    settings: {
      react: {
        version: 'detect'
      }
    }
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': eslintPluginReactHooks,
      'react-refresh': eslintPluginReactRefresh
    },
    rules: {
      ...eslintPluginReactHooks.configs.recommended.rules,
      ...eslintPluginReactRefresh.configs.vite.rules
    }
  },
  {
    // Scripts en JavaScript pur : un type de retour ne s'y écrit pas.
    files: ['scripts/**/*.mjs'],
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'off'
    }
  },
  eslintConfigPrettier
)
