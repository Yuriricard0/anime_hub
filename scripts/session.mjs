// Somente o servidor local recebe o token renovável do Supabase.
export function sessions(env, send = fetch) {
  const base = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const apikey = env.VITE_SUPABASE_PUBLISHABLE_KEY
  return async function handler(req, res, next) {
    if (req.url !== '/auth/yomi') return next()
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Content-Type', 'application/json')
    const end = (code, data = {}) => {
      res.statusCode = code
      res.end(JSON.stringify(data))
    }
    const host = req.headers.host
    const origin = 'http://' + host
    if (
      req.method !== 'POST' ||
      req.headers.origin !== origin ||
      !/^((localhost)|(127\.0\.0\.1)):\d+$/.test(host) ||
      req.headers['content-type'] !== 'application/json'
    )
      return end(403)
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) || !apikey || apikey.startsWith('sb_secret_'))
      return end(503)
    const cookie = 'yomi_' + base.slice(8).split('.')[0] + '_' + host.split(':')[1]
    const set = (value) =>
      res.setHeader(
        'Set-Cookie',
        cookie +
          '=' +
          encodeURIComponent(value) +
          '; Path=/auth/yomi; HttpOnly; SameSite=Strict; Max-Age=' +
          (value ? 2592000 : 0),
      )
    try {
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length > 4096) return end(413)
      }
      const input = JSON.parse(body)
      if (input.action === 'provider') {
        const settings = await send(base + '/auth/v1/settings', {
          headers: { apikey },
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        })
        if (!settings.ok) return end(502)
        return end(200, { google: (await settings.json()).external?.google === true })
      }
      const old = decodeURIComponent(
        (req.headers.cookie || '')
          .split('; ')
          .find((x) => x.startsWith(cookie + '='))
          ?.slice(cookie.length + 1) || '',
      )
      if (input.action === 'clear') {
        set('')
        return end(200)
      }
      if (input.action !== 'pkce' && input.action !== 'refresh_token') return end(400)
      const exchange = input.action === 'pkce'
      if (!exchange && !old) return end(204)
      if (exchange && (!input.auth_code || !input.code_verifier)) return end(400)
      const headers = { apikey, 'Content-Type': 'application/json' }
      const result = await send(base + '/auth/v1/token?grant_type=' + input.action, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify(
          exchange
            ? { auth_code: input.auth_code, code_verifier: input.code_verifier }
            : { refresh_token: old },
        ),
      })
      if (!result.ok) {
        if ([400, 401].includes(result.status)) set('')
        return end(result.status)
      }
      const session = await result.json()
      if (!session.access_token || !session.refresh_token) return end(502)
      const verify = await send(base + '/rest/v1/rpc/is_yomi_owner', {
        method: 'POST',
        headers: { ...headers, Authorization: 'Bearer ' + session.access_token },
        body: '{}',
        signal: AbortSignal.timeout(12000),
      })
      if (!verify.ok || (await verify.json()) !== true) {
        set('')
        return end(403)
      }
      set(session.refresh_token)
      return end(200, {
        access_token: session.access_token,
        expires_in: session.expires_in,
        user: session.user,
      })
    } catch {
      return end(502)
    }
  }
}
