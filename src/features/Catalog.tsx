import { imageURL } from '../services/endpoints'
import { useEffect, useState } from 'react'
import { catalog, details, defaults, genres, airing, type Options, type Details } from '../services/catalog'
import { normalize, type Kind, type Title } from '../services/library'

export function Cover({ item }: { item: Title }) {
  if (item.art !== undefined && !item.altCover) return <span className={'art art' + item.art} />
  const url = item.altCover || item.cover
  return (
    <span className="cover">
      {item.title.slice(0, 2).toUpperCase()}
      {url && (
        <img
          key={url}
          src={imageURL(url)}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.hidden = true
          }}
        />
      )}
    </span>
  )
}
const roles: Record<string, string> = {
  prequel: 'Prequela',
  sequel: 'Continuação',
  adaptation: 'Adaptação',
  side_story: 'História paralela',
  alternative_version: 'Versão alternativa',
  spinoff: 'Derivada',
  parent_story: 'História principal',
  other: 'Relacionada',
  summary: 'Resumo',
}
export function Info({ item, show }: { item: Title; show: (t: Title) => void }) {
  const [extra, set] = useState<Details>()
  const [error, fail] = useState(false)
  const [attempt, retry] = useState(0)
  const [similar, recommend] = useState<Title[]>([])
  const [note, notify] = useState('')
  useEffect(() => {
    const ctl = new AbortController()
    if (item.external)
      details(item, ctl.signal)
        .then((d) => {
          if (!ctl.signal.aborted) set(d)
        })
        .catch(() => {
          if (!ctl.signal.aborted) fail(true)
        })
    return () => ctl.abort()
  }, [item.external, attempt])
  const t = extra?.title || item
  const genre = Object.keys(genres).find((k) => t.genre.split(', ').includes(genres[k]))
  const specs = {
    Formato: t.format?.toUpperCase(),
    Estúdio: t.studio,
    Estreia: t.released?.split('-').reverse().join('/'),
    Fim: t.ended?.split('-').reverse().join('/'),
    Situação: t.airing,
    Classificação: t.age,
    Duração: t.duration ? t.duration + ' min' : null,
    'Nota no Kitsu': t.rating ? t.rating + '%' : null,
    Popularidade: t.rank ? '#' + t.rank : null,
    Capítulos: t.chapters,
    Autor: t.author,
  }
  async function suggest() {
    notify('Buscando títulos do mesmo gênero…')
    try {
      const data = await catalog(
        t.kind,
        { ...defaults, genre: genre || '', sort: '-averageRating' },
        new AbortController().signal,
      )
      const list = data.items.filter((i) => i.external !== t.external).slice(0, 6)
      recommend(list)
      notify(list.length ? '' : 'Sem sugestões disponíveis.')
    } catch {
      notify('Não foi possível buscar sugestões.')
    }
  }
  if (!item.external) return null
  return (
    <section className="info">
      {error ? (
        <button
          className="subtle"
          onClick={() => {
            fail(false)
            retry(attempt + 1)
          }}
        >
          Detalhes indisponíveis · Tentar de novo
        </button>
      ) : (
        !extra && (
          <p className="hint" role="status">
            Consultando o Kitsu…
          </p>
        )
      )}
      {t.localized && <p className="hint">{t.localized.filter((x) => x !== item.title).join(' · ')}</p>}
      <dl className="specs">
        {Object.entries(specs).map(([key, value]) =>
          value ? (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {t.genre && <p className="hint">{t.genre}</p>}
      <div className="actions">
        {t.url && (
          <a className="subtle" href={t.url} rel="noreferrer" target="_blank">
            Kitsu ↗
          </a>
        )}
        {t.trailer && (
          <a className="subtle" href={t.trailer} rel="noreferrer" target="_blank">
            Ver trailer ↗
          </a>
        )}
        {extra?.streams.map((s, i) => (
          <a key={i} className="subtle" href={s.url} rel="noreferrer" target="_blank">
            {s.site} ↗
          </a>
        ))}
      </div>
      {!!extra?.streams.length && <p className="hint">A disponibilidade varia por região.</p>}
      {!!extra?.people.length && (
        <details>
          <summary>Personagens</summary>
          <div className="cast">
            {extra.people.map((p, i) => (
              <div key={i}>
                {p.image && (
                  <img loading="lazy" src={imageURL(p.image)} alt="" referrerPolicy="no-referrer" />
                )}
                {p.name}
              </div>
            ))}
          </div>
        </details>
      )}
      {!!extra?.staff.length && (
        <details>
          <summary>Equipe de produção</summary>
          {extra.staff.map((text, i) => (
            <div key={i}>{text}</div>
          ))}
        </details>
      )}
      {!!extra?.relations.length && (
        <details>
          <summary>Temporadas e obras relacionadas</summary>
          {[...extra.relations]
            .sort((a, b) => (a.item.year || 9999) - (b.item.year || 9999))
            .map(({ role, item: i }, index) => (
              <button className="match" key={index} onClick={() => show(i)}>
                <Cover item={i} />
                <span>
                  {i.title}
                  <br />
                  <span className="hint">
                    {roles[role] || role} · {i.kind === 'anime' ? 'Anime' : 'Mangá'} {i.year}
                  </span>
                </span>
              </button>
            ))}
        </details>
      )}
      {genre && (
        <button className="subtle" onClick={suggest}>
          Descobrir mais de {genres[genre]} →
        </button>
      )}
      <div role="status">{note}</div>
      {similar.map((i) => (
        <button className="match" key={i.id} onClick={() => show(i)}>
          <Cover item={i} />
          {i.title}
        </button>
      ))}
    </section>
  )
}
const seasons = { winter: 'Inverno', spring: 'Primavera', summer: 'Verão', fall: 'Outono' }
const animeTypes = { TV: 'Série', movie: 'Filme', OVA: 'OVA', ONA: 'ONA', special: 'Especial' }
const bookTypes = {
  manga: 'Mangá',
  manhwa: 'Manhwa',
  manhua: 'Manhua',
  novel: 'Novel',
  oneshot: 'Volume único',
}
function values(choices: Record<string, string>) {
  return Object.entries(choices).map(([k, v]) => (
    <option key={k} value={k}>
      {v}
    </option>
  ))
}
export function Catalog({ kind, show }: { kind: Kind; show: (t: Title) => void }) {
  const anime = kind === 'anime'
  const [opt, set] = useState(defaults)
  const [request, run] = useState<Options>()
  const [results, fill] = useState<Title[]>([])
  const [more, next] = useState(false)
  const [message, tell] = useState('')
  const [busy, load] = useState(false)
  function input(key: keyof Options) {
    return {
      value: opt[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        set({ ...opt, [key]: e.target.value, page: 1 }),
    }
  }
  function submit(options: Options) {
    set(options)
    run({ ...options })
  }
  useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    fill([])
    next(false)
    tell('')
    load(true)
    catalog(kind, request, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        const shown = data.items.filter((i) => normalize(i.studio || '').includes(normalize(request.studio)))
        fill(shown)
        next(data.next)
        tell(
          shown.length
            ? ''
            : request.studio
              ? 'Nenhum estúdio correspondente nesta página.'
              : 'Nenhum resultado encontrado.',
        )
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          tell(
            e.message.includes('Limite')
              ? e.message
              : 'Não foi possível consultar o Kitsu. Verifique a conexão e tente novamente.',
          )
      })
      .finally(() => {
        if (!controller.signal.aborted) load(false)
      })
    return () => controller.abort()
  }, [request, kind])
  const today = new Date()
  return (
    <section className="catalog">
      <div className="actions presets">
        <button onClick={() => submit({ ...defaults, sort: '-userCount' })}>Populares</button>
        <button onClick={() => submit({ ...defaults, sort: '-averageRating' })}>Mais bem avaliados</button>
        <button onClick={() => submit({ ...defaults, status: 'current', sort: '-startDate' })}>
          Lançamentos
        </button>
        <button onClick={() => submit({ ...defaults, status: 'upcoming', sort: 'startDate' })}>
          Em breve
        </button>
        {anime && (
          <button
            onClick={() =>
              submit({
                ...defaults,
                season: Object.keys(seasons)[Math.floor(today.getMonth() / 3)],
                year: String(today.getFullYear()),
                sort: '-userCount',
              })
            }
          >
            Temporada atual
          </button>
        )}
      </div>
      <form
        className="actions"
        onSubmit={(e) => {
          e.preventDefault()
          submit({ ...opt, page: 1 })
        }}
      >
        <input
          type="search"
          aria-label="Busca no Kitsu"
          placeholder="Buscar título no catálogo"
          {...input('query')}
        />
        <select aria-label="Gênero" {...input('genre')}>
          <option value="">Todos os gêneros</option>
          {values(genres)}
        </select>
        <select aria-label="Ordenar catálogo" {...input('sort')}>
          <option value="">Relevância</option>
          {values({
            '-userCount': 'Popularidade',
            '-averageRating': 'Melhor nota',
            '-startDate': 'Recentes',
            startDate: 'Estreia em ordem crescente',
          })}
        </select>
        <button className="btn primary" disabled={busy}>
          Buscar no Kitsu
        </button>
        <details className="morefilters">
          <summary>Mais filtros</summary>
          <div className="actions">
            <input
              type="number"
              placeholder="Ano"
              aria-label="Ano"
              min={1900}
              max={2100}
              {...input('year')}
            />
            {anime && (
              <select aria-label="Temporada" {...input('season')}>
                <option value="">Temporada</option>
                {values(seasons)}
              </select>
            )}
            <select aria-label="Formato" {...input('format')}>
              <option value="">Formato</option>
              {values(anime ? animeTypes : bookTypes)}
            </select>
            <select aria-label="Situação" {...input('status')}>
              <option value="">Situação</option>
              {values(airing)}
            </select>
            {anime && <input placeholder="Estúdio nesta página" {...input('studio')} />}
            <button
              type="button"
              className="subtle"
              onClick={() => {
                set(defaults)
                run(undefined)
                fill([])
                tell('')
                load(false)
                next(false)
              }}
            >
              Limpar filtros
            </button>
          </div>
        </details>
      </form>
      <div role="status" className="hint">
        {busy ? 'Consultando o Kitsu…' : message}
      </div>
      {busy && (
        <div className="posters">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="skeleton animate-pulse" key={i} />
          ))}
        </div>
      )}
      {!!results.length && (
        <div className="posters">
          {results.map((i) => (
            <button key={i.id} onClick={() => show(i)}>
              <Cover item={i} />
              <b>{i.title}</b>
              <span className="hint">
                {[i.year, i.format?.toUpperCase(), i.rating ? i.rating + '%' : null]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </button>
          ))}
        </div>
      )}
      {request && (more || request.page > 1) && (
        <div className="actions">
          <button
            className="btn"
            disabled={busy || request.page === 1}
            onClick={() => submit({ ...request, page: request.page - 1 })}
          >
            Anterior
          </button>
          {request.page}
          <button
            className="btn"
            disabled={busy || !more}
            onClick={() => submit({ ...request, page: request.page + 1 })}
          >
            Próxima
          </button>
        </div>
      )}
    </section>
  )
}
