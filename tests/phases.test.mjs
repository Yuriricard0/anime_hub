import { test } from 'node:test'
import assert from 'node:assert/strict'
import { listing, match, week, month, countdown } from '../src/services/calendar.ts'
import {
  resolveZone,
  changeGroup,
  entry,
  groups,
  splitGroups,
  episodes,
  nextEpisode,
  percent,
  reorder,
} from '../src/services/library.ts'
import { endpoint } from '../scripts/discovery.mjs'
import { sessions } from '../scripts/session.mjs'
import { Readable } from 'node:stream'

test('Calendário respeita fuso, ano bissexto, virada de ano e horário ausente', () => {
  assert.equal(resolveZone('America/Sao_Paulo'), 'America/Sao_Paulo')
  assert.equal(resolveZone('inválido'), resolveZone())
  const row = {
    id: 1,
    url: 'https://www.tvmaze.com/episodes/1',
    airstamp: '2026-01-01T08:15:00+09:00',
    show: { name: 'Exemplo', type: 'Animation' },
  }
  const one = listing(
    [row, { ...row, airstamp: null }, { ...row, url: 'javascript:foo' }],
    'America/Sao_Paulo',
  )
  assert.equal(one.length, 1)
  assert.equal(one[0].local, '2025-12-31')
  assert.equal(listing([row], 'Asia/Tokyo')[0].local, '2026-01-01')
  assert.equal(week('2026-01-01')[0], '2025-12-29')
  assert.equal(month('2024-02-28').length, 29)
  assert.equal(month('2025-02-28').length, 28)
  assert.equal(countdown(61000, 0), 'Em 2min')
  assert.equal(countdown(1, 1), 'Horário já passou')
  const item = { kind: 'anime', title: 'Outro nome', localized: ['Exemplo'] }
  assert(match(item, one[0]))
  assert(!match({ ...item, kind: 'manga' }, one[0]))
})

test('O próximo episódio preenche lacunas, inclusive com total desconhecido', () => {
  const base = entry({ kind: 'anime', id: 'id', title: 'Exemplo', genre: '', total: 4 })
  const first = episodes(episodes(base, 1), 3, true)
  assert.equal(nextEpisode(first), 2)
  assert.equal(percent(first), 50)
  const all = episodes(first, 4)
  assert.equal(nextEpisode(all), null)
  assert.equal(nextEpisode({ ...all, total: undefined }), 5)
})
test('Coleções sem duplicatas e ordenação sem alterar os volumes originais', () => {
  assert.deepEqual(splitGroups(' Clássicos,Classicos, , Série A, série a'), ['Clássicos', 'Série A'])
  assert.deepEqual(groups({ collection: 'Inicial' }), ['Inicial'])
  const vols = [
    { page: 5, pages: 10 },
    { page: 0, pages: 0 },
  ]
  assert.equal(percent({ kind: 'manga', volumes: vols }), 25)
  assert.equal(reorder(vols, 0, -1), vols)
  assert.equal(reorder(vols, 0, 1)[1], vols[0])
  assert.equal(vols[0].page, 5)
})

test('Renomear, unir e remover coleções preserva os títulos e os arquivos', () => {
  const a = {
    ...entry({ title: 'A', id: 'a', kind: 'manga' }),
    collections: ['Ação', 'Clássicos'],
    volumes: [{ id: 'pdf' }],
  }
  const b = { ...entry({ title: 'B', id: 'b', kind: 'anime' }), collection: 'acao' }
  const next = changeGroup({ items: [a, b], history: [] }, 'Ação', 'Clássicos')
  assert.deepEqual(next.items.map(groups), [['Clássicos'], ['Clássicos']])
  const deleted = changeGroup(next, 'Clássicos', '')
  assert.deepEqual(deleted.items.map(groups), [[], []])
  assert.deepEqual(deleted.items[0].volumes, [{ id: 'pdf' }])
  assert.equal(deleted.history.length, 4)
  assert.equal(a.collections.length, 2)
  assert.throws(() => changeGroup(next, 'Clássicos', 'A,B'))
})
test('Rotas de descoberta aceitam somente dados e capas do catálogo e grade japonesa', () => {
  assert.equal(endpoint('/api/kitsu/anime/1'), 'https://kitsu.app/api/edge/anime/1')
  assert.equal(
    endpoint('/api/capa/manga/poster_images/01/a.jpg'),
    'https://media.kitsu.app/manga/poster_images/01/a.jpg',
  )
  assert.equal(
    endpoint('/api/grade?date=2026-01-01'),
    'https://api.tvmaze.com/schedule?country=JP&date=2026-01-01',
  )
  for (const path of [
    '/api/kitsu/users',
    '/api/kitsu/manga?include=users',
    '/api/kitsu/anime?redirect=abc',
    '/api/capa/anime/page.svg',
    '//example.com/api/kitsu/anime',
    '/api/grade?date=no',
  ])
    assert.equal(endpoint(path), undefined)
})

const origin = 'http://127.0.0.1:4174'
const env = {
  VITE_SUPABASE_URL: 'https://test.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
}
async function simulate(handler, input, cookie = '', source = origin) {
  const req = Readable.from([JSON.stringify(input)])
  Object.assign(req, {
    url: '/auth/yomi',
    method: 'POST',
    headers: { host: '127.0.0.1:4174', origin: source, 'content-type': 'application/json', cookie },
  })
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v
    },
    end(body) {
      this.body = body
    },
  }
  await handler(req, res, () => assert.fail('rota inválida'))
  return res
}
test('Prévia verifica a disponibilidade do Google antes de redirecionar', async () => {
  for (const google of [true, false]) {
    const handler = sessions(env, async (url) => {
      assert.equal(url, env.VITE_SUPABASE_URL + '/auth/v1/settings')
      return Response.json({ external: { google, email: true } })
    })
    const result = await simulate(handler, { action: 'provider' })
    assert.equal(result.statusCode, 200)
    assert.deepEqual(JSON.parse(result.body), { google })
  }
})
const exchange = { action: 'pkce', auth_code: 'teste', code_verifier: 'v' }
test('Sessão rejeita origem estranha, falta de configuração e usuário sem acesso', async () => {
  const handler = sessions(env, async (url) =>
    Response.json(
      url.endsWith('is_yomi_owner') ? false : { access_token: 'access', refresh_token: 'refresh' },
    ),
  )
  assert.equal((await simulate(handler, exchange, '', 'https://example.org')).statusCode, 403)
  assert.equal((await simulate(sessions({}), exchange)).statusCode, 503)
  assert.equal((await simulate(handler, { action: 'refresh_token' })).statusCode, 204)
  assert.equal((await simulate(handler, { action: 'pkce' })).statusCode, 400)
  const rejected = await simulate(handler, exchange)
  assert.equal(rejected.statusCode, 403)
  assert.equal(rejected.body, '{}')
  assert.match(rejected.headers['Set-Cookie'], /Max-Age=0/)
})
test('Simulação de sessão local renova por cookie HttpOnly e apaga na saída', async () => {
  const bodies = []
  const handler = sessions(env, async (url, params) => {
    if (url.endsWith('is_yomi_owner')) return Response.json(true)
    bodies.push(JSON.parse(params.body))
    return Response.json({
      access_token: 'access',
      refresh_token: 'secret' + bodies.length,
      provider_token: 'private',
      user: { id: 1 },
    })
  })
  const initial = await simulate(handler, exchange)
  assert.equal(initial.statusCode, 200)
  assert.deepEqual(JSON.parse(initial.body), { access_token: 'access', user: { id: 1 } })
  const cookie = initial.headers['Set-Cookie']
  assert.match(cookie, /HttpOnly; SameSite=Strict/)
  assert.match(cookie, /Path=\/auth\/yomi/)
  const renewed = await simulate(handler, { action: 'refresh_token' }, cookie.split(';')[0])
  assert.deepEqual(bodies[1], { refresh_token: 'secret1' })
  assert.match(renewed.headers['Set-Cookie'], /secret2/)
  const clear = await simulate(handler, { action: 'clear' })
  assert.match(clear.headers['Set-Cookie'], /Max-Age=0/)
})
