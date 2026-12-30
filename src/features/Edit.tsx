import { useState } from 'react'
import { groups, splitGroups, type Entry } from '../services/library'
async function cover(file: File) {
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw Error('Use JPG, PNG ou WebP de até 8 MB.')
  const source = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 360 / source.width, 540 / source.height)
    canvas.width = Math.max(1, Math.round(source.width * scale))
    canvas.height = Math.max(1, Math.round(source.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error()
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', 0.82)
  } finally {
    source.close()
  }
}
export function Edit({ item, save }: { item: Entry; save: (item: Entry, a: string) => void }) {
  const [image, set] = useState(item.altCover)
  const [busy, load] = useState(false)
  const [error, tell] = useState('')
  const books = item.kind === 'manga'
  return (
    <details className="edit">
      <summary>Editar obra, coleções e notas</summary>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const text = (key: string) => String(f.get(key) || '').trim()
          const collections = splitGroups(text('groups'))
          const total = Number(text('total')) || undefined
          if (collections.some((s) => s.length > 80)) return tell('Cada coleção aceita até 80 caracteres.')
          if (total && total < (item.episodes.at(-1) || 0))
            return tell('Há episódios marcados além deste total.')
          const title = text('title')
          if (!title) return tell('Digite um título.')
          save(
            {
              ...item,
              title,
              altCover: image,
              description: text('description'),
              year: Number(text('year')) || undefined,
              total,
              ...(books
                ? { chapters: Number(text('chapters')) || undefined, author: text('author') }
                : { studio: text('studio') }),
              genre: text('genre'),
              collection: collections[0] || '',
              collections,
              notes: text('notes'),
            },
            'Detalhes salvos',
          )
          e.currentTarget.closest('details')?.removeAttribute('open')
        }}
      >
        <label>
          Título pessoal
          <input name="title" maxLength={140} defaultValue={item.title} required />
        </label>
        <label>
          Gêneros
          <input name="genre" maxLength={480} defaultValue={item.genre} />
        </label>
        <label>
          {books ? 'Autor' : 'Estúdio'}
          <input
            name={books ? 'author' : 'studio'}
            maxLength={180}
            defaultValue={books ? item.author : item.studio}
          />
        </label>
        <label>
          Ano
          <input type="number" name="year" min="1800" max="2200" defaultValue={item.year} />
        </label>
        <label>
          {books ? 'Volumes oficiais' : 'Total de episódios'}
          <input type="number" name="total" min="1" max="50000" defaultValue={item.total} />
        </label>
        {books && (
          <label>
            Capítulos oficiais
            <input type="number" name="chapters" min="1" max="50000" defaultValue={item.chapters} />
          </label>
        )}
        <label className="wide">
          Coleções · separe com vírgula
          <input
            name="groups"
            placeholder="Clássicos, favoritos de 2026"
            defaultValue={groups(item).join(', ')}
          />
        </label>
        <label className="wide">
          Sinopse
          <textarea name="description" maxLength={4000} defaultValue={item.description} />
        </label>
        <label className="wide">
          Anotações privadas
          <textarea name="notes" maxLength={3000} defaultValue={item.notes} />
        </label>
        <div className="wide">
          <label>
            Capa personalizada
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={async (e) => {
                const f = e.currentTarget.files?.[0]
                if (!f) return
                load(true)
                tell('')
                try {
                  set(await cover(f))
                } catch {
                  tell('Não foi possível abrir a capa. Use JPG, PNG ou WebP de até 8 MB.')
                } finally {
                  load(false)
                }
              }}
            />
          </label>
          {image && (
            <div className="actions">
              <img className="previewCover" src={image} alt="Prévia da capa" />
              <button type="button" onClick={() => set(undefined)}>
                Remover capa personalizada
              </button>
            </div>
          )}
        </div>
        <div role="alert" className="wide">
          {error}
        </div>
        <button disabled={busy} className="btn primary">
          Salvar detalhes
        </button>
      </form>
    </details>
  )
}
