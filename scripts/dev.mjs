import { build, preview } from 'vite'

// A compilação incremental evita a varredura de diretórios superiores pelo otimizador no Windows.
const outDir = 'dist-dev'
const config = { mode: 'development', configLoader: 'native' }
const watcher = await build({
  ...config,
  build: {
    outDir,
    minify: false,
    watch: { exclude: ['**/.local/**', '**/dist/**', '**/dist-dev/**', '**/node_modules/**'] },
  },
})
let ready = false
let running = false
watcher.on('event', async (event) => {
  if (event.code === 'ERROR') console.error(event.error)
  if (event.code === 'BUNDLE_END') {
    ready = true
    await event.result.close()
  }
  if (event.code !== 'END' || !ready) return
  ready = false
  if (running) {
    console.log('Alterações compiladas. Atualize a aba.')
    return
  }
  running = true
  try {
    const server = await preview({
      ...config,
      build: { outDir },
      preview: { host: '127.0.0.1', port: 5173, strictPort: true },
    })
    server.printUrls()
  } catch (e) {
    console.error(e)
    await watcher.close()
    process.exitCode = 1
  }
})
