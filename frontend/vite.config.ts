import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const basePath = process.env.VITE_BASE_PATH ?? '/DEVOPS/'

export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss()],
})
