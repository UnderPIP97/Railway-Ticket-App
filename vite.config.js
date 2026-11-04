import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import parseHandler from './api/parse.js'
import pnrHandler from './api/pnr.js'

const SERVER_ENV_PREFIXES = ['GROQ_', 'IRCTC_']

const serveRoute = (server, path, handler) => {
  server.middlewares.use(path, (req, res) => {
    let raw = ''
    req.on('data', (chunk) => { raw += chunk })
    req.on('end', () => {
      try {
        req.body = raw ? JSON.parse(raw) : {}
      } catch {
        req.body = {}
      }
      handler(req, res)
    })
  })
}

// Vercel serves api/ in production. This serves the same routes on the dev server.
const devApi = () => ({
  name: 'dev-api',
  configureServer(server) {
    serveRoute(server, '/api/parse', parseHandler)
    serveRoute(server, '/api/pnr', pnrHandler)
  },
})

export default defineConfig(({ mode }) => {
  // Loaded for the server only. Without a VITE_ prefix these never reach the browser.
  // This config re-runs in the same process on restart, and loadEnv prefers values
  // already in process.env, so clear the old ones to pick up edits to .env.local.
  Object.keys(process.env)
    .filter((key) => SERVER_ENV_PREFIXES.some((prefix) => key.startsWith(prefix)))
    .forEach((key) => delete process.env[key])
  Object.assign(process.env, loadEnv(mode, process.cwd(), SERVER_ENV_PREFIXES))

  return {
    plugins: [react(), devApi()],
  }
})
