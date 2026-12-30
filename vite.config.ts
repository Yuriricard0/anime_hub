import { discovery } from './scripts/discovery.mjs'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { sessions } from './scripts/session.mjs'
export default defineConfig(({ mode }) => {
  const middleware = sessions(loadEnv(mode, process.cwd(), 'VITE_'))
  return {
    plugins: [
      tailwindcss(),
      {
        name: 'yomi-local-session',
        configureServer(server) {
          server.middlewares.use(middleware)
          server.middlewares.use(discovery)
        },
        configurePreviewServer(server) {
          server.middlewares.use(middleware)
          server.middlewares.use(discovery)
        },
      },
    ],
    server: {
      watch: { ignored: ['**/.local/**'] },
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local/**'] },
    },
    optimizeDeps: { entries: ['index.html'] },
  }
})
