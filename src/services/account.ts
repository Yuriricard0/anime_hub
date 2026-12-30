import type { Library } from './library'
const base = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
export const configured =
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) && !!apikey && !apikey.startsWith('sb_secret_')
const back = () => location.origin + location.pathname
const safe64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
export async function signIn() {
  if (!configured) throw Error('Configure o Supabase primeiro.')
  if (localServer) {
    const status = await fetch('/auth/yomi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'provider' }),
      signal: AbortSignal.timeout(12000),
    })
    if (!status.ok) throw Error('Não foi possível consultar o Supabase. Confira a conexão e tente novamente.')
    if (!(await status.json()).google) {
      throw Error('O login Google ainda está desativado no Supabase. Enquanto isso, sua biblioteca local continua disponível.')
    }
  }
  const verifier = safe64(crypto.getRandomValues(new Uint8Array(48)))
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const params = new URLSearchParams({
    provider: 'google',
    redirect_to: back(),
    code_challenge: safe64(new Uint8Array(hash)),
    code_challenge_method: 's256',
  })
  sessionStorage.setItem('yomi.pkce', verifier)
  location.assign(base + '/auth/v1/authorize?' + params)
}
const localServer = ['localhost', '127.0.0.1'].includes(location.hostname)
type Session = {
  access_token: string
  refresh_token?: string
  expires_in: number
  user: {
    id: string
    email: string
    user_metadata: { full_name?: string; avatar_url?: string }
    identities?: { provider: string; identity_data: { sub: string } }[]
  }
}
let session: Session | undefined,
  expires = 0
let renewing: Promise<void> | undefined
async function request(path: string, body?: unknown, token?: string) {
  const res = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(16000),
    headers: {
      apikey,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  })
  if (!res.ok)
    throw Error(
      res.status === 401
        ? 'Sessão expirada. Entre novamente.'
        : 'Falha ao acessar a conta. Verifique permissões e configuração.',
    )
  return res.status === 204 ? null : res.json()
}
async function token(grant: string, body: unknown) {
  const owner = session
  let next: Session
  if (localServer) {
    const res = await fetch('/auth/yomi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ action: grant, ...(body as object) }),
    })
    if (res.status === 204) return
    if (!res.ok)
      throw Error(
        res.status === 403 ? 'Conta sem acesso ao Yomi.' : 'Falha ao recuperar a sessão. Entre novamente.',
      )
    next = await res.json()
  } else next = await request('/auth/v1/token?grant_type=' + grant, body)
  if (owner !== session) throw Error('Sessão encerrada.')
  session = next
  expires = Date.now() + next.expires_in * 1000
}
export async function disconnect() {
  const old = session
  session = undefined
  if (localServer)
    await fetch('/auth/yomi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"action":"clear"}',
      signal: AbortSignal.timeout(6000),
    })
  if (old) await request('/auth/v1/logout?scope=local', {}, old.access_token)
}
async function api(path: string, body?: unknown) {
  if (session && expires < Date.now() + 60000) {
    renewing ??= token('refresh_token', { refresh_token: session.refresh_token }).finally(() => {
      renewing = undefined
    })
    await renewing
  }
  if (!session) throw Error('Entre novamente.')
  return request('/rest/v1/' + path, body, session.access_token)
}
export async function callback() {
  const params = new URLSearchParams(location.search)
  if (!configured) return
  const restoring = !params.has('code') && !params.has('error')
  if (restoring && !localServer) return
  const verifier = sessionStorage.getItem('yomi.pkce')
  sessionStorage.removeItem('yomi.pkce')
  if (!restoring) history.replaceState(null, '', back() + '#perfil')
  if (!restoring && (!verifier || !params.get('code'))) throw Error('Login interrompido. Tente novamente.')
  try {
    if (restoring) {
      await token('refresh_token', {})
      if (!session) return
    } else await token('pkce', { auth_code: params.get('code'), code_verifier: verifier })
    if (!(await api('rpc/is_yomi_owner', {}))) throw Error('Esta conta não tem acesso ao Yomi.')
    const user = session!.user
    const sub = user.identities?.find((i) => i.provider === 'google')?.identity_data.sub
    if (!sub) throw Error('Conta Google não identificada.')
    return {
      photo: user.user_metadata.avatar_url?.startsWith('https://lh3.googleusercontent.com/')
        ? user.user_metadata.avatar_url
        : undefined,
      email: user.email,
      name: user.user_metadata.full_name || user.email,
      sub,
    }
  } catch (e) {
    await disconnect().catch(() => {})
    throw e
  }
}
export type Account = NonNullable<Awaited<ReturnType<typeof callback>>>
export async function pull(): Promise<{ revision: number; data: Library } | undefined> {
  return api('rpc/load_yomi', {})
}
export async function push(expected: number, payload: Library): Promise<number | null> {
  return api('rpc/save_yomi', { expected, payload })
}
