import { edge } from './endpoints.ts'
import type { Kind, Title } from './library'

export type Options = {
  query: string
  sort: string
  year: string
  season: string
  genre: string
  format: string
  status: string
  studio: string
  page: number
}
export const defaults: Options = {
  query: '',
  sort: '',
  year: '',
  season: '',
  genre: '',
  format: '',
  status: '',
  studio: '',
  page: 1,
}
export const genres: Record<string, string> = {
  action: 'Ação',
  adventure: 'Aventura',
  comedy: 'Comédia',
  drama: 'Drama',
  fantasy: 'Fantasia',
  horror: 'Terror',
  romance: 'Romance',
  mystery: 'Mistério',
  supernatural: 'Sobrenatural',
  sports: 'Esportes',
  'science-fiction': 'Ficção científica',
  'slice-of-life': 'Cotidiano',
}
export const airing: Record<string, string> = {
  current: 'Em lançamento',
  finished: 'Concluído',
  upcoming: 'Em breve',
  unreleased: 'Sem estreia',
  tba: 'A anunciar',
}
type Ref = { type: string; id: string }
type Photo = { medium?: string; small?: string; large?: string; original?: string }
interface Resource extends Ref {
  attributes: {
    canonicalTitle?: string
    titles?: Record<string, string>
    abbreviatedTitles?: string[]
    synopsis?: string
    startDate?: string
    endDate?: string
    status?: string
    subtype?: string
    averageRating?: string
    popularityRank?: number
    youtubeVideoId?: string
    episodeCount?: number
    volumeCount?: number
    chapterCount?: number
    episodeLength?: number
    ageRating?: string
    nsfw?: boolean
    posterImage?: Photo
    coverImage?: Photo
    role?: string
    slug?: string
    title?: string
    name?: string
    canonicalName?: string
    image?: Photo
    url?: string
    siteName?: string
  }
  relationships?: Record<string, { data?: Ref[] | Ref | null }>
}
type ResponseData = { data: Resource[] | Resource; included?: Resource[]; links?: { next?: string } }
export type Details = {
  title: Title
  people: { name: string; image?: string }[]
  relations: { role: string; item: Title }[]
  streams: { site: string; url: string }[]
  staff: string[]
}
const picture = (p?: string) => (p && /^https:\/\/media\.kitsu\.(app|io)\//.test(p) ? p : undefined)
const safe = (r: Resource) => !r.attributes.nsfw && r.attributes.ageRating !== 'R18'
function mapData(json: ResponseData) {
  const index = new Map((json.included || []).map((x) => [x.type + x.id, x]))
  function related(r: Resource, key: string) {
    const refs = r.relationships?.[key]?.data
    return (Array.isArray(refs) ? refs : refs ? [refs] : [])
      .map((ref) => index.get(ref.type + ref.id))
      .filter((x): x is Resource => !!x)
  }
  const staff = (r: Resource) =>
    related(r, 'staff')
      .map((s) => ({ role: s.attributes.role || '', name: related(s, 'person')[0]?.attributes.name }))
      .filter((p) => p.name)
  function title(r: Resource): Title {
    const a = r.attributes,
      kind = r.type as Kind,
      alt = a.titles || {}
    const names = [
      alt.pt_br,
      alt.pt,
      alt.en,
      a.canonicalTitle,
      alt.en_jp,
      alt.ja_jp,
      ...(a.abbreviatedTitles || []),
    ].filter((n): n is string => !!n)
    const prod = related(r, 'productions')
    const studios = prod
      .filter((p) => p.attributes.role === 'studio')
      .map((p) => related(p, 'company')[0]?.attributes.name)
      .filter(Boolean)
    const tags = related(r, 'categories')
      .map((i) => genres[i.attributes.slug || ''] || i.attributes.title)
      .filter(Boolean)
    const total = kind === 'anime' ? a.episodeCount : a.volumeCount
    return {
      id: 'kitsu-' + kind + '-' + r.id,
      external: r.id,
      kind,
      title: names[0] || 'Título indisponível',
      localized: [...new Set(names)],
      genre: tags.join(', '),
      year: Number(a.startDate?.slice(0, 4)) || undefined,
      released: a.startDate || undefined,
      ended: a.endDate || undefined,
      description: a.synopsis?.slice(0, 3500),
      author:
        kind === 'manga'
          ? [
              ...new Set(
                staff(r)
                  .filter((s) => /story|art|author|original/i.test(s.role))
                  .map((s) => s.name),
              ),
            ].join(', ')
          : undefined,
      cover: picture(a.posterImage?.medium || a.posterImage?.small || a.posterImage?.original),
      banner: picture(a.coverImage?.large || a.coverImage?.original),
      total: total && total > 0 ? total : undefined,
      chapters: a.chapterCount || undefined,
      format: a.subtype,
      studio: studios.join(', '),
      age: a.ageRating,
      rating: Number(a.averageRating) || undefined,
      rank: a.popularityRank,
      airing: airing[a.status || ''],
      duration: a.episodeLength || undefined,
      url: 'https://kitsu.app/' + kind + '/' + r.id,
      trailer:
        a.youtubeVideoId && /^[\w-]{11}$/.test(a.youtubeVideoId)
          ? 'https://www.youtube.com/watch?v=' + a.youtubeVideoId
          : undefined,
    }
  }
  return { title, staff, related }
}

export function parseList(json: ResponseData) {
  if (!Array.isArray(json.data)) throw Error('Formato inesperado do catálogo.')
  const { title } = mapData(json)
  return { items: json.data.filter(safe).map(title), next: !!json.links?.next }
}

export function parseDetails(json: ResponseData): Details {
  const r = json.data
  if (Array.isArray(r) || !safe(r)) throw Error('Obra indisponível.')
  const { title, staff, related } = mapData(json)
  const relations = related(r, 'mediaRelationships').flatMap((s) =>
    related(s, 'destination')
      .filter((i) => ['anime', 'manga'].includes(i.type) && safe(i))
      .map((i) => ({ role: s.attributes.role || '', item: title(i) })),
  )
  const people = related(r, 'characters')
    .sort((a, b) => Number(b.attributes.role === 'main') - Number(a.attributes.role === 'main'))
    .flatMap((c) => related(c, 'character'))
    .slice(0, 12)
    .map((c) => ({
      name: c.attributes.canonicalName || c.attributes.name || '',
      image: picture(c.attributes.image?.original),
    }))
  const streams = related(r, 'streamingLinks').flatMap((x) => {
    const url = x.attributes.url
    if (
      !url ||
      !/^https:\/\/(?:www\.)?(?:netflix\.com|crunchyroll\.com|disneyplus\.com|primevideo\.com|hidive\.com|hulu\.com|youtube\.com|amazon\.com)\//i.test(
        url,
      )
    )
      return []
    return [{ site: related(x, 'streamer')[0]?.attributes.siteName || new URL(url).hostname, url }]
  })
  return {
    title: title(r),
    people,
    streams,
    relations,
    staff: staff(r)
      .map((x) => x.name + ' · ' + x.role)
      .slice(0, 12),
  }
}

const cache = new Map<string, { until: number; data: ResponseData }>()
let available = 0
async function fetchKitsu(path: string, params: URLSearchParams, signal: AbortSignal): Promise<ResponseData> {
  const url = edge + path + '?' + params
  const hit = cache.get(url)
  if (hit && hit.until > Date.now()) return hit.data
  const wait = Math.max(available - Date.now(), 0)
  if (wait > 5000) throw Error('Aguarde para consultar o catálogo novamente.')
  available = Date.now() + wait + 750
  if (wait) await new Promise((r) => setTimeout(r, wait))
  signal.throwIfAborted()
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.api+json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(16000)]),
    referrerPolicy: 'no-referrer',
  })
  if (response.status === 429) {
    available = Date.now() + 60000
    throw Error('Limite do catálogo atingido. Aguarde um minuto.')
  }
  if (!response.ok) throw Error('Catálogo indisponível.')
  const data = await response.json()
  if (cache.size >= 18) cache.delete([...cache.keys()][0])
  cache.set(url, { until: Date.now() + 300000, data })
  return data
}

export async function catalog(kind: Kind, opt: Options, signal: AbortSignal) {
  const params = new URLSearchParams({
    'page[limit]': '12',
    'page[offset]': String((opt.page - 1) * 12),
    include: kind === 'anime' ? 'categories,productions.company' : 'categories,staff.person',
  })
  const filters = {
    text: opt.query.trim(),
    subtype: opt.format,
    status: opt.status,
    categories: opt.genre,
    seasonYear: kind === 'anime' ? opt.year : '',
    season: kind === 'anime' ? opt.season : '',
    year: kind === 'manga' ? opt.year : '',
  }
  for (const [key, value] of Object.entries(filters)) if (value) params.set('filter[' + key + ']', value)
  if (opt.sort) params.set('sort', opt.sort)
  return parseList(await fetchKitsu(kind, params, signal))
}
export async function details(t: Title, signal: AbortSignal) {
  if (!t.external || !/^\d+$/.test(t.external)) throw Error('Falta selecionar a obra no Kitsu.')
  const include =
    'categories,mediaRelationships.destination,staff.person' +
    (t.kind === 'anime' ? ',characters.character,productions.company,streamingLinks.streamer' : '')
  return parseDetails(await fetchKitsu(t.kind + '/' + t.external, new URLSearchParams({ include }), signal))
}
