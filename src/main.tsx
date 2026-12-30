import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './styles/utilities.css'
import './styles/base.css'
import './styles/features.css'
import './styles/discovery.css'

createRoot(document.getElementById('root')!).render(<App />)

if (
  import.meta.env.PROD &&
  import.meta.env.MODE !== 'development' &&
  'serviceWorker' in navigator &&
  location.protocol.startsWith('http')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Modo offline indisponível.'))
  })
}
