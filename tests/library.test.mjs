import { test } from 'node:test'
import assert from 'node:assert/strict'
import { change, empty, entry, episodes, summary, current } from '../src/services/library.ts'
import { atPage, identify, sorted } from '../src/services/pdf.ts'
import { parseList } from '../src/services/catalog.ts'
const a = entry({ kind: 'anime', id: 'a', title: 'Teste', genre: '', total: 3 })
test('Episódios avulsos, conclusão e reabertura', () => {
  const first = episodes(a, 3, true)
  const second = episodes(first, 1, true)
  assert.deepEqual(second.episodes, [1, 3])
  assert.equal(second.status, 1)
  const all = episodes(second, 2, true)
  assert.equal(all.status, 2)
  assert.equal(episodes(all, 3, true).status, 1)
  assert.deepEqual(a.episodes, [])
  for (const n of [-1, 4, NaN, 1.3]) assert.throws(() => episodes(a, n))
})
test('Edição não duplica obra, favoritos independentes e histórico preservado', () => {
  const db = change(change(empty(), a, 'novo'), { ...episodes(a, 3), favorite: true, score: 8 }, 'concluído')
  assert.equal(db.items.length, 1)
  assert.equal(summary(db.items).episodes, 3)
  assert.equal(summary(db.items).score, '8.0')
  assert.equal(summary(db.items).favorites, 1)
  const removed = change(db, a, 'removido', true)
  assert.equal(removed.history.length, 3)
  assert.equal(removed.items.length, 0)
})
test('PDF renomeado mantém identificação. Arquivo inválido não entra', async () => {
  const file = (name) => new File(['%PDF-1.7 test'], name)
  const v = await identify(file('Vol. 10.pdf'))
  const w = await identify(file('Vol. 2.pdf'))
  assert.equal(v.id, w.id)
  assert.equal(sorted([v, w])[0].name, w.name)
  assert.equal(atPage(v, 9, 8).page, 8)
  assert.equal(atPage(v, 0, 8).page, 1)
  assert.equal(current({ volumes: [w, atPage(v, 3, 8)] }).page, 3)
  await assert.rejects(identify(new File(['x'], 'conteudo.pdf')))
  await assert.rejects(identify(file('x.txt')))
})
test('Catálogo aceita campos ausentes e restringe capas e trailers', () => {
  const t = parseList({
    data: [
      {
        id: '53',
        type: 'anime',
        attributes: {
          canonicalTitle: 'Exemplo',
          posterImage: { medium: 'http://example.com' },
          youtubeVideoId: 'x',
        },
      },
    ],
  }).items[0]
  assert.equal(t.id, 'kitsu-anime-53')
  assert.equal(t.cover, undefined)
  assert.equal(t.total, undefined)
  assert.equal(t.trailer, undefined)
})
