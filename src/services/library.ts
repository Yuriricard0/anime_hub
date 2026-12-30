export type Kind = 'anime' | 'manga'
export interface Volume {
  unit?: 'volume' | 'chapter' | 'other'
  id: string
  name: string
  size: number
  driveId?: string
  page: number
  pages: number
  marks: number[]
  updated: number
}
export interface Title {
  id: string
  kind: Kind
  title: string
  genre: string
  year?: number
  art?: number
  cover?: string
  description?: string
  external?: string
  localized?: string[]
  banner?: string
  format?: string
  chapters?: number
  rating?: number
  rank?: number
  studio?: string
  released?: string
  ended?: string
  airing?: string
  age?: string
  altCover?: string
  total?: number
  author?: string
  duration?: number
  url?: string
  trailer?: string
}
export interface Entry extends Title {
  collections?: string[]
  added?: number
  folderId?: string
  status: number
  favorite: boolean
  score: number
  notes: string
  episodes: number[]
  volumes: Volume[]
  collection: string
  updated: number
}
export type Event = { id: string; title: string; kind: Kind; time: number; action: string }
export type Library = {
  items: Entry[]
  history: Event[]
  zone?: string
  theme?: 'ink' | 'paper'
  folder?: string
}
export const empty = (): Library => ({ items: [], history: [] })
export const states = {
  anime: ['Quero assistir', 'Assistindo', 'Concluído', 'Pausado', 'Abandonado', 'Reassistindo'],
  manga: ['Quero ler', 'Lendo', 'Concluído', 'Pausado', 'Abandonado', 'Relendo'],
}
export function entry(title: Title): Entry {
  return {
    ...title,
    status: 0,
    favorite: false,
    score: 0,
    notes: '',
    episodes: [],
    volumes: [],
    collection: '',
    added: Date.now(),
    updated: Date.now(),
  }
}
export function change(db: Library, item: Entry, action: string, remove = false): Library {
  const time = Date.now()
  const items = db.items.filter((x) => x.id !== item.id)
  if (!remove) items.unshift({ ...item, updated: time })
  const { id, title, kind } = item
  const previous = db.history[0]
  const history =
    previous?.id === id && previous.action === action && time - previous.time < 1500
      ? db.history
      : [{ id, title, kind, time, action }, ...db.history]
  return { ...db, items, history }
}
export function episodes(item: Entry, n: number, single = false): Entry {
  if (!Number.isInteger(n) || n < 0 || n > (item.total || 50000) || n > 50000 || (single && n === 0))
    throw Error('Número de episódio inválido.')
  const values = single
    ? item.episodes.includes(n)
      ? item.episodes.filter((e) => e !== n)
      : [...item.episodes, n].sort((a, b) => a - b)
    : Array.from({ length: n }, (_, i) => i + 1)
  const status = values.length === item.total ? 2 : values.length ? (item.status === 5 ? 5 : 1) : 0
  return { ...item, episodes: values, status }
}
export function current(item: Entry) {
  return item.volumes.filter((v) => v.page > 0).sort((a, b) => b.updated - a.updated)[0]
}
export function progress(item: Entry) {
  if (item.kind === 'anime') return item.episodes.length + ' ep.' + (item.total ? ' de ' + item.total : '')
  const v = current(item)
  return v ? v.name + ' · Pág. ' + v.page : item.volumes.length + ' PDF(s)'
}
export function summary(items: Entry[]) {
  const anime = items.filter((i) => i.kind === 'anime')
  const rated = items.filter((i) => i.score)
  return {
    anime: anime.length,
    manga: items.length - anime.length,
    favorites: items.filter((i) => i.favorite).length,
    complete: items.filter((i) => i.status === 2).length,
    episodes: anime.reduce((a, i) => a + i.episodes.length, 0),
    volumes: items.flatMap((i) => i.volumes).length,
    score: rated.length ? (rated.reduce((a, i) => a + i.score, 0) / rated.length).toFixed(1) : '—',
  }
}
export function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}
export function resolveZone(value?: string) {
  if (value)
    try {
      return new Intl.DateTimeFormat('pt-BR', { timeZone: value }).resolvedOptions().timeZone
    } catch {
      /* Recorre ao fuso do dispositivo. */
    }
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}
export function local(): Library {
  const raw = localStorage.getItem('yomi.personal.v1')
  if (!raw) return empty()
  const db = JSON.parse(raw)
  if (!Array.isArray(db.items) || !Array.isArray(db.history)) throw Error('Biblioteca inválida.')
  return db
}
export function splitGroups(input: string) {
  const names = new Map<string, string>()
  for (const name of input
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean))
    if (!names.has(normalize(name))) names.set(normalize(name), name)
  return [...names.values()]
}
export function groups(item: Entry) {
  return item.collections?.length ? item.collections : splitGroups(item.collection || '')
}
export function changeGroup(db: Library, from: string, to: string): Library {
  const target = to.trim()
  if (!from.trim() || target.includes(',') || target.length > 80)
    throw Error('Use um nome de até 80 caracteres sem vírgula.')
  const members = db.items.filter((i) => groups(i).some((name) => normalize(name) === normalize(from)))
  if (!members.length) return db
  const selected = new Set(members)
  const items = db.items.map((item) => {
    if (!selected.has(item)) return item
    const collections = splitGroups(
      groups(item)
        .map((name) => (normalize(name) === normalize(from) ? target : name))
        .join(','),
    )
    return { ...item, collections, collection: collections[0] || '' }
  })
  const time = Date.now()
  const action = target ? 'Coleção ' + from + ' renomeada para ' + target : 'Coleção ' + from + ' removida'
  const changes = members.map(({ id, title, kind }) => ({ id, title, kind, time, action }))
  return { ...db, items, history: [...changes, ...db.history] }
}
export function nextEpisode(item: Entry) {
  const gap = item.episodes.findIndex((v, i) => v !== i + 1)
  const n = gap === -1 ? item.episodes.length + 1 : gap + 1
  return n > (item.total || 50000) ? null : n
}
export function percent(item: Entry) {
  if (item.kind === 'anime') return item.total ? Math.round((100 * item.episodes.length) / item.total) : null
  if (!item.volumes.length) return null
  return Math.round(
    (100 * item.volumes.reduce((s, v) => s + (v.pages ? v.page / v.pages : 0), 0)) / item.volumes.length,
  )
}
export function reorder<T>(list: T[], index: number, step: number) {
  const dest = index + step
  if (index < 0 || index >= list.length || dest < 0 || dest >= list.length) return list
  const copy = list.slice()
  copy.splice(dest, 0, ...copy.splice(index, 1))
  return copy
}
