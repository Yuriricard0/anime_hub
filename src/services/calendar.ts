import { scheduleURL } from './endpoints.ts'
import { normalize, type Entry } from './library.ts'
export type Airing = {
  id: number
  title: string
  url: string
  episode?: number
  season?: number
  at: number
  local: string
  channel?: string
}
type Listing = {
  id: number
  season?: number
  number?: number
  airstamp?: string
  url: string
  show: { name: string; type: string; network?: { name: string } }
}
export function dayKey(date: Date, zone: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}
export function shift(key: string, n: number) {
  const date = new Date(key + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + n)
  return date.toISOString().slice(0, 10)
}
export function week(key: string) {
  const offset = (new Date(key + 'T12:00:00Z').getUTCDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) => shift(key, i - offset))
}
export function month(key: string) {
  const start = key.slice(0, 7) + '-01'
  const d = new Date(start + 'T12:00:00Z')
  return Array.from(
    { length: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate() },
    (_, i) => shift(start, i),
  )
}
export function listing(rows: Listing[], zone: string): Airing[] {
  return rows
    .filter(
      (e) =>
        e.show.type === 'Animation' &&
        e.airstamp &&
        Number.isFinite(Date.parse(e.airstamp)) &&
        e.url.startsWith('https://www.tvmaze.com/'),
    )
    .map((e) => ({
      id: e.id,
      title: e.show.name,
      episode: e.number,
      season: e.season,
      url: e.url,
      channel: e.show.network?.name,
      at: Date.parse(e.airstamp!),
      local: dayKey(new Date(e.airstamp!), zone),
    }))
}
const clean = (v: string) => normalize(v).replace(/[^\p{L}\d]/gu, '')
export function match(item: Entry, event: Airing) {
  const names = [item.title, ...(item.localized || [])]
  return (
    item.kind === 'anime' &&
    names.some((n) => clean(n) === clean(event.title) || clean(n) === clean(event.title.split(':')[0]))
  )
}
export function countdown(at: number, now: number) {
  const min = Math.ceil((at - now) / 60000)
  if (min <= 0) return 'Horário já passou'
  const h = Math.floor(min / 60)
  return 'Em ' + (h >= 24 ? Math.floor(h / 24) + 'd ' : '') + (h ? (h % 24) + 'h ' : '') + (min % 60) + 'min'
}
const cache = new Map<string, { until: number; rows: Listing[] }>()
let available = 0
export async function schedule(
  keys: string[],
  zone: string,
  signal: AbortSignal,
  report: (events: Airing[], count: number, total: number) => void,
) {
  const start = shift(keys[0], -1)
  const days = Array.from({ length: keys.length + 2 }, (_, i) => shift(start, i))
  const events = new Map<number, Airing>()
  for (const [i, date] of days.entries()) {
    signal.throwIfAborted()
    let hit = cache.get(date)
    if (!hit || hit.until < Date.now()) {
      const wait = Math.max(0, available - Date.now())
      if (wait > 4000) throw Error('Aguarde um minuto antes de consultar novamente.')
      available = Date.now() + wait + 700
      if (wait) await new Promise((r) => setTimeout(r, wait))
      signal.throwIfAborted()
      const res = await fetch(scheduleURL + date, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(14000)]),
        referrerPolicy: 'no-referrer',
      })
      if (res.status === 429) available = Date.now() + 60000
      if (!res.ok) throw Error('TVmaze indisponível.')
      hit = { until: Date.now() + 600000, rows: await res.json() }
      if (cache.size >= 85) cache.delete([...cache.keys()][0])
      cache.set(date, hit)
    }
    for (const e of listing(hit.rows, zone)) if (keys.includes(e.local)) events.set(e.id, e)
    report(
      [...events.values()].sort((a, b) => a.at - b.at),
      i + 1,
      days.length,
    )
  }
}
