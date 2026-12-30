import { Readable } from 'node:stream'

// Integrações públicas somente de leitura. Cookies e cabeçalhos do visitante nunca são encaminhados.
export function endpoint(input) {
  if (input.length > 2000) return
  const url = new URL(input, 'http://localhost')
  if (url.origin !== 'http://localhost') return
  const path = url.pathname
  if (/^\/api\/kitsu\/(anime|manga)(\/\d+)?$/.test(path)) {
    for (const [key, value] of url.searchParams) {
      if (
        !/^(filter\[(text|seasonYear|season|status|categories|subtype|year)\]|include|sort|page\[(limit|offset)\])$/.test(
          key,
        )
      )
        return
      if (key === 'page[limit]' && value !== '12') return
      if (
        key === 'include' &&
        !/^(categories|mediaRelationships\.destination|characters\.character|productions\.company|streamingLinks\.streamer|staff\.person)(,(categories|mediaRelationships\.destination|characters\.character|productions\.company|streamingLinks\.streamer|staff\.person))*$/.test(
          value,
        )
      )
        return
    }
    return 'https://kitsu.app/api/edge/' + path.slice(11) + url.search
  }
  if (path === '/api/grade' && /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || ''))
    return 'https://api.tvmaze.com/schedule?country=JP&date=' + url.searchParams.get('date')
  if (/^\/api\/capa\/(anime|manga|characters)\/[a-z0-9_/-]+\.(jpg|jpeg|png|gif|webp)$/i.test(path))
    return 'https://media.kitsu.app/' + path.slice(10)
}
export async function discovery(req, res, next) {
  if (!req.url.startsWith('/api/')) return next()
  const target = endpoint(req.url)
  if (req.method !== 'GET' || !target || req.headers['sec-fetch-site'] === 'cross-site') {
    res.writeHead(400)
    res.end()
    return
  }
  const picture = target.startsWith('https://media.kitsu.app/')
  try {
    const source = await fetch(target, {
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
      headers: {
        Accept: picture
          ? 'image/*'
          : target.includes('kitsu.app')
            ? 'application/vnd.api+json'
            : 'application/json',
      },
    })
    const type = source.headers.get('content-type')?.split(';')[0] || ''
    if (
      !source.ok ||
      !source.body ||
      !(picture ? /^image\/(gif|png|webp|jpeg)$/ : /^application\/(vnd\.api\+)?json$/).test(type)
    ) {
      res.writeHead(source.status === 429 ? 429 : 502)
      res.end()
      return
    }
    res.writeHead(200, {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': picture ? 'private, max-age=86400' : 'private, max-age=120',
    })
    const stream = Readable.fromWeb(source.body)
    stream.on('error', () => res.destroy())
    res.on('close', () => stream.destroy())
    stream.pipe(res)
  } catch {
    if (!res.headersSent) res.writeHead(502)
    res.end()
  }
}
