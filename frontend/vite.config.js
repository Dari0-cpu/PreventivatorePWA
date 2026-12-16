import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Le prove di stampa aspettano fino a 3 s le immagini (che jsdom non carica): 5 s non bastano.
  test: { testTimeout: 15000 },
})
