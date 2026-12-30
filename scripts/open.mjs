import { preview } from 'vite'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const url = 'http://127.0.0.1:4174/'
async function available() {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2500), redirect: 'error' })
    return response.ok && (await response.text()).includes('<title>Yomi')
  } catch {
    return false
  }
}
if (!(await available())) {
  if (!existsSync('dist/index.html')) throw Error('Gere a versão local com node --run build.')
  const server = await preview({
    configLoader: 'native',
    preview: { host: '127.0.0.1', port: 4174, strictPort: true },
  })
  if (!(await available())) {
    server.httpServer.close()
    throw Error('A prévia local não respondeu.')
  }
  console.log('Yomi em ' + url + ' · Deixe esta janela aberta durante o uso. Ctrl+C encerra o servidor.')
}
if (process.platform === 'win32' && !process.argv.includes('--check')) {
  spawn('explorer.exe', [url], { windowsHide: true, stdio: 'ignore' }).unref()
}
