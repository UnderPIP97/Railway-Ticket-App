import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import parseHandler from './api/parse.js'

// Vercel serves api/ in production. This serves the same route on the dev server.
const devApi = () => ({
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api/parse', (req, res) => {
      let raw = ''
      req.on('data', (chunk) => { raw += chunk })
      req.on('end', () => {
        try {
          req.body = raw ? JSON.parse(raw) : {}
        } catch {
          req.body = {}
        }
        parseHandler(req, res)
      })
    })
  },
})

export default defineConfig(({ mode }) => {
  // Loaded for the server only. Without a VITE_ prefix these never reach the browser.
  // This config re-runs in the same process on restart, and loadEnv prefers values
  // already in process.env, so clear the old ones to pick up edits to .env.local.
  Object.keys(process.env)
    .filter((key) => key.startsWith('GROQ_'))
    .forEach((key) => delete process.env[key])
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'GROQ_'))

  return {
    plugins: [react(), devApi()],
  }
})
