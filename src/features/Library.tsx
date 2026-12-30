import { Edit } from './Edit'
import { useEffect, useState } from 'react'
import {
  groups,
  nextEpisode,
  percent,
  current,
  entry,
  episodes,
  normalize,
  progress,
  states,
  summary,
  type Entry,
  type Kind,
  type Library,
  type Title,
} from '../services/library'
import { Cover } from './Catalog'
type Open = (item: Title) => void

export function Manual({ kind, save, items }: { kind: Kind; save: (item: Entry) => void; items: Entry[] }) {
  const [error, tell] = useState('')
  return (
    <details className="manual">
      <summary>Cadastrar {kind === 'anime' ? 'anime' : 'mangá'} manualmente</summary>
      <form
        className="actions"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const text = (key: string) => String(data.get(key) || '').trim()
          const title = text('title')
          if (!title || items.some((i) => i.kind === kind && normalize(i.title) === normalize(title)))
            return tell('Informe um título que ainda não esteja na biblioteca.')
          save(
            entry({
              id: crypto.randomUUID(),
              kind,
              title,
              genre: text('genre'),
              author: text('author'),
              total: Number(text('total')) || undefined,
            }),
          )
          e.currentTarget.reset()
          tell('')
        }}
      >
        <input placeholder="Título" aria-label="Título" required name="title" maxLength={140} />
        <input placeholder="Gênero" name="genre" maxLength={60} />
        {kind === 'manga' && <input placeholder="Autor" name="author" maxLength={120} />}
        <input
          placeholder={kind === 'anime' ? 'Episódios' : 'Volumes'}
          aria-label="Total"
          type="number"
          min="1"
          max="50000"
          name="total"
        />
        <button className="btn primary">Cadastrar</button>
      </form>
      <div role="alert">{error}</div>
    </details>
  )
}

export function Tracker({ item, save }: { item: Entry; save: (i: Entry, a: string) => void }) {
  const [offset, page] = useState(0)
  const [number, set] = useState(String(item.episodes.length))
  const anime = item.kind === 'anime'
  useEffect(() => set(String(item.episodes.length)), [item.episodes.length])
  function count(n: number, single = false) {
    const next = episodes(item, n, single)
    set(String(next.episodes.length))
    save(
      next,
      single
        ? 'Episódio ' + n + (next.episodes.includes(n) ? ' assistido' : ' desmarcado')
        : next.episodes.length + ' episódio(s) assistido(s)',
    )
  }
  const max = Math.min(50000, item.total || Math.max(24, (item.episodes.at(-1) || 0) + 1))
  useEffect(() => {
    if (offset >= max) page(Math.max(0, Math.floor((max - 1) / 24) * 24))
  }, [offset, max])
  return (
    <section className="tracker">
      <div className="actions">
        <select
          aria-label="Status"
          value={item.status}
          onChange={(e) => {
            const status = +e.target.value
            if (status === 2 && anime && item.total) {
              count(item.total)
              return
            }
            save({ ...item, status }, states[item.kind][status])
          }}
        >
          {states[item.kind].map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
        <button
          className="btn"
          aria-pressed={item.favorite}
          onClick={() =>
            save(
              { ...item, favorite: !item.favorite },
              item.favorite ? 'Favorito removido' : 'Favorito adicionado',
            )
          }
        >
          {item.favorite ? '♥ Favorito' : '♡ Favoritar'}
        </button>
        <select
          aria-label="Nota"
          value={item.score}
          onChange={(e) => save({ ...item, score: +e.target.value }, 'Avaliação alterada')}
        >
          <option value="0">Sem nota</option>
          {Array.from({ length: 10 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1} / 10
            </option>
          ))}
        </select>
      </div>
      {anime && (
        <>
          <h3>{progress(item)}</h3>
          <p className="hint">
            {nextEpisode(item)
              ? 'Próximo episódio pendente · ' + nextEpisode(item)
              : 'Todos os episódios marcados'}{' '}
            · Última atividade em {new Date(item.updated).toLocaleString('pt-BR')}
          </p>
          {item.total && (
            <progress value={item.episodes.length} max={item.total} aria-label="Progresso da temporada" />
          )}
          <form
            className="actions"
            onSubmit={(e) => {
              e.preventDefault()
              if (
                !item.episodes.some((v, i) => v !== i + 1) ||
                confirm('Substituir a seleção pelos primeiros ' + number + ' episódios?')
              )
                count(+number)
            }}
          >
            <label>
              Até o episódio{' '}
              <input
                type="number"
                aria-label="Até o episódio"
                min="0"
                max={item.total || 50000}
                value={number}
                required
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <button className="btn">Aplicar</button>
            <button
              className="btn primary"
              type="button"
              disabled={nextEpisode(item) === null}
              onClick={() => {
                const n = nextEpisode(item)
                if (n) count(n, true)
              }}
            >
              +1 episódio
            </button>
          </form>
          <details>
            <summary>Marcar episódios individuais</summary>
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault()
                const ep = Number(new FormData(e.currentTarget).get('ep'))
                if (ep > max && !item.total) {
                  if (confirm('Marcar somente o episódio ' + ep + ' como assistido?')) count(ep, true)
                  else return
                }
                page(Math.floor((ep - 1) / 24) * 24)
              }}
            >
              <input
                type="number"
                min="1"
                max={item.total || 50000}
                name="ep"
                required
                placeholder="Nº do episódio"
                aria-label="Ir ao episódio"
              />
              <button className="btn">Ir ao episódio</button>
            </form>
            <div className="episodes">
              {Array.from({ length: Math.max(0, Math.min(24, max - offset)) }, (_, i) => i + offset + 1).map(
                (n) => (
                  <button key={n} aria-pressed={item.episodes.includes(n)} onClick={() => count(n, true)}>
                    {n}
                  </button>
                ),
              )}
            </div>
            {max > 24 && (
              <div className="actions">
                <button disabled={!offset} onClick={() => page(offset - 24)}>
                  Anterior
                </button>
                <button disabled={offset + 24 >= max} onClick={() => page(offset + 24)}>
                  Próxima
                </button>
              </div>
            )}
          </details>
        </>
      )}
      <Edit item={item} save={save} />
    </section>
  )
}

export function Shelves({
  items,
  show,
  home = false,
  manage,
}: {
  items: Entry[]
  show: Open
  home?: boolean
  manage?: (from: string, to: string) => void
}) {
  const [query, set] = useState('')
  const [favorite, fav] = useState(false)
  const [status, filter] = useState('')
  const [order, sort] = useState('')
  const [group, selectGroup] = useState('')
  const [genre, selectGenre] = useState('')
  const [author, selectAuthor] = useState('')
  const [layout, display] = useState(false)
  const options = (values: string[]) =>
    [...new Set(values.map((v) => v.trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      .map((t) => <option key={t}>{t}</option>)
  const names = [...new Map(items.flatMap(groups).map((g) => [normalize(g), g])).values()]
  const filtered = items.filter(
    (i) =>
      (!group || groups(i).some((g) => normalize(g) === normalize(group))) &&
      (!genre ||
        i.genre
          .split(',')
          .map((x) => x.trim())
          .includes(genre)) &&
      (!author || i.author === author) &&
      (!favorite || i.favorite) &&
      (!status || states[i.kind][i.status] === status) &&
      normalize([i.title, i.genre, i.author, ...groups(i)].join(' ')).includes(normalize(query)),
  )
  if (order === 'name') filtered.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  if (order === 'added') filtered.sort((a, b) => (b.added || b.updated) - (a.added || a.updated))
  if (order === 'progress') filtered.sort((a, b) => (percent(b) ?? -1) - (percent(a) ?? -1))
  if (order === 'reading') filtered.sort((a, b) => (current(b)?.updated || 0) - (current(a)?.updated || 0))
  if (order === 'score') filtered.sort((a, b) => b.score - a.score)
  return (
    <>
      {!home && !!items.length && (
        <div className="actions toolbar">
          <input
            type="search"
            placeholder="Título, autor, gênero ou coleção"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
          <select aria-label="Filtrar status" value={status} onChange={(e) => filter(e.target.value)}>
            <option value="">Todos os status</option>
            {[...new Set([...states.anime, ...states.manga])].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Coleções" value={group} onChange={(e) => selectGroup(e.target.value)}>
            <option value="">Todas as coleções</option>
            {options(names)}
          </select>
          <select aria-label="Gênero" value={genre} onChange={(e) => selectGenre(e.target.value)}>
            <option value="">Todos os gêneros</option>
            {options(items.flatMap((i) => i.genre.split(',')))}
          </select>
          <select aria-label="Autor" value={author} onChange={(e) => selectAuthor(e.target.value)}>
            <option value="">Todos os autores</option>
            {options(items.map((i) => i.author || ''))}
          </select>
          <select aria-label="Ordenar" value={order} onChange={(e) => sort(e.target.value)}>
            <option value="">Atividade recente</option>
            <option value="name">Nome</option>
            <option value="score">Minha nota</option>
            <option value="added">Adicionados por último</option>
            <option value="reading">Última leitura</option>
            <option value="progress">Progresso</option>
          </select>
          <button className="btn" onClick={() => display(!layout)}>
            {layout ? 'Ver em grade' : 'Ver em lista'}
          </button>
          <button className="btn" aria-pressed={favorite} onClick={() => fav(!favorite)}>
            ♥ Favoritos
          </button>
        </div>
      )}
      {group && manage && (
        <details className="manual" key={group}>
          <summary>Organizar coleção · {group}</summary>
          <form
            className="actions"
            onSubmit={(e) => {
              e.preventDefault()
              const value = String(new FormData(e.currentTarget).get('group') || '').trim()
              if (!value || value.includes(',')) return alert('Informe um nome sem vírgula.')
              if (value === group) return
              const existing = names.find(
                (name) => normalize(name) === normalize(value) && normalize(name) !== normalize(group),
              )
              if (existing && !confirm('Juntar esta coleção com ' + existing + '? As obras serão mantidas.'))
                return
              manage(group, existing || value)
              selectGroup(existing || value)
            }}
          >
            <input aria-label="Nome da coleção" name="group" maxLength={80} required defaultValue={group} />
            <button className="btn">Renomear</button>
            <button
              className="subtle"
              type="button"
              onClick={() => {
                if (!confirm('Remover a coleção ' + group + '? As obras e os arquivos serão mantidos.'))
                  return
                manage(group, '')
                selectGroup('')
              }}
            >
              Remover coleção
            </button>
          </form>
        </details>
      )}
      {!filtered.length && !home && (
        <p>
          {items.length
            ? 'Nenhuma obra com esses filtros.'
            : 'Comece escolhendo uma obra em Animes ou Mangás.'}
        </p>
      )}
      {(['anime', 'manga'] as Kind[]).map((kind) => {
        const list = filtered.filter(
          (i) =>
            i.kind === kind &&
            (!home ||
              ((i.status === 1 || i.status === 5) && (kind === 'anime' ? i.episodes.length : current(i)))),
        )
        if (!list.length) return null
        return (
          <section key={kind} className="shelf">
            <div className="row">
              <h2>
                {home
                  ? kind === 'anime'
                    ? 'Continuar assistindo'
                    : 'Continuar lendo'
                  : kind === 'anime'
                    ? 'Animes'
                    : 'Mangás'}
              </h2>
              {home && <a href="#biblioteca">Ver todos ↗</a>}
            </div>
            <div className={'grid books' + (layout ? ' listLayout' : '')}>
              {list.slice(0, home ? 4 : undefined).map((i) => (
                <button className="card" key={i.id} onClick={() => show(i)}>
                  <span className="frame">
                    <Cover item={i} />
                  </span>
                  <span className="caption">
                    <b>
                      {i.favorite ? '♥ ' : ''}
                      {i.title}
                    </b>
                    <span>{states[kind][i.status]}</span>
                    <br />
                    <span>{progress(i)}</span>
                    {percent(i) !== null && (
                      <span className="progress" title={percent(i) + '% dos itens disponíveis'}>
                        <i style={{ width: percent(i) + '%' }} />
                      </span>
                    )}
                    {!home && !!groups(i).length && <span className="hint">{groups(i).join(' · ')}</span>}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </>
  )
}

export function Stats({ db }: { db: Library }) {
  const [kind, filter] = useState('')
  const [date, select] = useState('')
  const [limit, more] = useState(12)
  const data = summary(db.items)
  const events = db.history.filter(
    (e) => (!kind || e.kind === kind) && (!date || new Date(e.time).toLocaleDateString('sv-SE') === date),
  )
  return (
    <section className="stats">
      <h2>Minha atividade</h2>
      <div className="numbers">
        {Object.entries({
          Animes: data.anime,
          Mangás: data.manga,
          Episódios: data.episodes,
          PDFs: data.volumes,
          Concluídos: data.complete,
          Favoritos: data.favorites,
          'Nota média': data.score,
        }).map(([label, n]) => (
          <div key={label}>
            <b>{n}</b>
            {label}
          </div>
        ))}
      </div>
      <div className="actions">
        <h2>Histórico</h2>
        <select aria-label="Tipo de obra" value={kind} onChange={(e) => filter(e.target.value)}>
          <option value="">Tudo</option>
          <option value="anime">Animes</option>
          <option value="manga">Mangás</option>
        </select>
        <input
          type="date"
          aria-label="Data de atividade"
          value={date}
          onChange={(e) => select(e.target.value)}
        />
      </div>
      {!events.length && <p>Nenhuma atividade registrada.</p>}
      {events.slice(0, limit).map((e, i) => (
        <div key={e.time + '-' + i} className="volume">
          <b>{e.title}</b>
          {e.action}
          <time>{new Date(e.time).toLocaleString('pt-BR')}</time>
        </div>
      ))}
      {events.length > limit && (
        <button className="btn" onClick={() => more(limit + 12)}>
          Mostrar mais
        </button>
      )}
    </section>
  )
}
