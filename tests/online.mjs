import assert from 'node:assert/strict'
import { catalog, details, defaults } from '../src/services/catalog.ts'
import { schedule } from '../src/services/calendar.ts'
const signal = AbortSignal.timeout(120000)
const animes = await catalog(
  'anime',
  {
    ...defaults,
    query: 'Frieren',
    year: '2023',
    season: 'fall',
    genre: 'fantasy',
    format: 'TV',
    status: 'finished',
    sort: '-averageRating',
  },
  signal,
)
const frieren = animes.items.find((t) => t.external === '46474')
assert.equal(frieren.total, 28)
const expanded = await details(frieren, signal)
assert(expanded.relations.some((r) => r.role === 'sequel'))
console.log(
  frieren.title,
  frieren.total,
  'eps.',
  expanded.relations.length,
  'relações',
  expanded.streams.length,
  'fontes',
)
const classic = await details({ kind: 'anime', external: '1' }, signal)
assert(classic.people.length > 0)
console.log(classic.title.title, classic.people.length, 'personagens')
const mangas = await catalog('manga', { ...defaults, query: 'Berserk' }, signal)
const book = mangas.items.find((i) => i.external === '8')
assert(book.author.includes('Miura'))
console.log(book.title, book.author)
const day = '2026-12-29'
let count = 0
await schedule([day], 'America/Sao_Paulo', signal, (events) => {
  count = events.length
})
assert(count > 0)
console.log(day, count, 'horários TVmaze')
