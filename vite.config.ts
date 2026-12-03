import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { voidPlugin } from 'void'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  plugins: process.env.VITEST
    ? []
    : [
        devtools(),
        voidPlugin(),
        tanstackStart({ server: { entry: 'server.ts' } }),
        tailwindcss(),
        react(),
      ],
  test: {
    environment: 'node',
  },
  server: {
    host: true,
  },
})
