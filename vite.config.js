import path from 'path'
import { fileURLToPath } from 'url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ command, mode }) => {
  // A deployed build with no API URL would silently talk to localhost, so stop the build instead.
  if (command === 'build' && !loadEnv(mode, __dirname, 'VITE_').VITE_API_URL) {
    throw new Error('VITE_API_URL is not set. Set it in Vercel (Preview = staging API, Production = production API).')
  }
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },
    server: { port: 5174 },
  }
})
