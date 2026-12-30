import { imageURL } from '../services/endpoints'
import { useEffect, useRef, useState } from 'react'
import { initialTheme, type Theme } from '../config/theme'
import { Icon, type Glyph } from '../components/Icon'
import { anime, manga, works, search } from '../config/showcase'
import { Calendar } from '../components/Calendar'
import { Catalog, Cover, Info } from '../features/Catalog'
import { Manual, Shelves, Stats } from '../features/Library'
import { Work } from '../features/Work'
import { useLibrary } from '../services/useLibrary'
import { configured, signIn } from '../services/account'
import { change, changeGroup, groups, entry, normalize, type Entry, type Title } from '../services/library'

const links: [string, string, Glyph][] = [
  ['inicio', 'Início', 'home'],
  ['animes', 'Animes', 'anime'],
  ['mangas', 'Mangás', 'manga'],
  ['calendario', 'Calendário', 'calendar'],
  ['biblioteca', 'Biblioteca', 'library'],
  ['perfil', 'Perfil', 'profile'],
]
function route() {
  return links.find(([key]) => key === location.hash.slice(1).split('/')[0]) ?? links[0]
}
function featured(id: number): Title {
  const { title, genre, description, year, total } = works[id]
  const external = ['43806', '42765', '12', '46474', '7442', '1482', '8', '59289', '1456'][id]
  return {
    external,
    id: 'feature-' + id,
    art: id,
    kind: manga.includes(id) ? 'manga' : 'anime',
    title,
    genre,
    description,
    year,
    total: total || undefined,
  }
}
function Art({ id }: { id: number }) {
  return <span aria-hidden="true" className={'art art' + id} />
}
function heading(w: Title) {
  return (
    <>
      <h1>{w.title}</h1>
      <div className="meta">
        {w.kind === 'manga' ? 'Mangá' : 'Anime'}
        {w.year && (
          <>
            <em />
            {w.year}
          </>
        )}
        {w.total && (
          <>
            <em />
            {w.total} {w.kind === 'anime' ? 'episódios' : 'volumes'}
          </>
        )}
        {w.genre && (
          <>
            <em /> {w.genre.split(', ').slice(0, 2).join(' · ')}
          </>
        )}
      </div>
      <p>{w.description}</p>
    </>
  )
}

export function App() {
  const lib = useLibrary()
  const { db, user, update } = lib
  const [localTheme, setTheme] = useState(initialTheme)
  const theme = (user && db.theme) || localTheme
  const [hash, setHash] = useState(location.hash)
  const [page, name] = route()
  const [legacy, clearLegacy] = useState<number[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem('yomi.preview.list') || '[]')
      return Array.isArray(ids) ? ids.filter((i) => Number.isInteger(i) && works[i]) : []
    } catch {
      return []
    }
  })
  const [slide, setSlide] = useState(0)
  const [panel, open] = useState<Title | 'search' | null>(null)
  const [query, setQuery] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const start = useRef(0)
  const selected = db.items.find((i) => hash === '#biblioteca/' + i.id)
  const find = (t: Title) =>
    db.items.find((i) => {
      if (i.id === t.id) return true
      if (i.kind !== t.kind) return false
      const key = i.external || (i.art !== undefined ? featured(i.art).external : undefined)
      if (key && t.external) return key === t.external
      return normalize(i.title) === normalize(t.title) && (!i.year || !t.year || i.year === t.year)
    })
  const matches = db.items.filter((i) =>
    normalize([i.title, i.author, i.genre, ...groups(i), ...(i.localized || [])].join(' ')).includes(
      normalize(query),
    ),
  )
  const results = [
    ...matches,
    ...search(query)
      .map(featured)
      .filter((i) => !find(i)),
  ]
  const books = page === 'mangas'
  const kind = books ? 'manga' : 'anime'
  useEffect(() => {
    function updateHash() {
      setHash(location.hash)
      open(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', updateHash)
    return () => window.removeEventListener('hashchange', updateHash)
  }, [])
  useEffect(() => {
    document.title = (selected?.title || name) + ' · Yomi'
  }, [name, selected?.title])
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (panel === null) el.close()
    else {
      el.showModal()
      el.scrollTop = 0
      el.querySelector<HTMLElement>(panel === 'search' ? 'input' : 'button')?.focus()
    }
  }, [panel])
  function changeTheme() {
    const next: Theme = theme === 'paper' ? 'ink' : 'paper'
    if (user) update((d) => ({ ...d, theme: next }))
    else {
      setTheme(next)
      try {
        localStorage.setItem('yomi.theme', next)
      } catch {
        /* Somente nesta sessão. */
      }
    }
  }
  function save(item: Entry, action: string) {
    update((d) => change(d, item, action))
  }
  function visit(item: Entry) {
    open(null)
    location.hash = 'biblioteca/' + item.id
  }
  function show(item: Title) {
    const saved = find(item)
    if (saved) visit(saved)
    else open(item)
  }
  function listButton(t: Title) {
    const saved = find(t)
    return (
      <button
        className="btn"
        aria-pressed={!!saved}
        onClick={() => {
          if (saved) visit(saved)
          else save(entry(t), 'Adicionado à biblioteca')
        }}
      >
        <Icon name={saved ? 'check' : 'mark'} />
        {saved ? 'Abrir na lista' : 'Minha lista'}
      </button>
    )
  }
  function cards(ids: number[], books = false) {
    return (
      <div className={'grid ' + (books ? 'books' : '')}>
        {ids.map((id) => {
          const t = featured(id)
          return (
            <button className="card" key={id} onClick={() => show(t)}>
              <span className="frame">
                <Art id={id} />
                {find(t) && <span className="badge">Na lista</span>}
              </span>
              <span className="caption">
                <b>{t.title}</b>
                {books && (
                  <span>
                    {t.genre} · {t.year}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    )
  }
  function shelf(books: boolean) {
    return (
      <section className="shelf">
        <div className="row">
          <h2>{books ? 'Mangás em destaque' : 'Seleção de animes'}</h2>
          <a href={books ? '#mangas' : '#animes'}>
            Ver todos <Icon name="arrow" />
          </a>
        </div>
        {cards(books ? manga : anime, books)}
      </section>
    )
  }
  if (lib.loading)
    return (
      <div className="page">
        <p className="wrap">Carregando conta…</p>
      </div>
    )
  return (
    <div className="page" data-theme={theme}>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('conteudo')?.focus()
        }}
      >
        Pular para o conteúdo
      </a>
      <header>
        <div className="wrap row">
          <a className="brand" href="#inicio">
            <img src="/mark.svg" alt="" />
            yomi
          </a>
          <nav aria-label="Principal">
            {links.map(([key, title, icon]) => (
              <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined}>
                <Icon name={icon} />
                {title}
              </a>
            ))}
          </nav>
          <div className="tools">
            <button
              className="tool"
              aria-label="Pesquisar"
              onClick={() => {
                setQuery('')
                open('search')
              }}
            >
              <Icon name="search" />
            </button>
            <button
              className="tool"
              onClick={changeTheme}
              aria-label={theme === 'paper' ? 'Modo escuro' : 'Modo claro'}
            >
              <Icon name={theme === 'paper' ? 'moon' : 'sun'} />
            </button>
            <a className="avatar" href="#perfil" aria-label="Meu perfil">
              {user?.photo ? <img src={user.photo} referrerPolicy="no-referrer" alt="" /> : <Art id={7} />}
            </a>
          </div>
        </div>
      </header>
      {(lib.error || lib.conflict) && (
        <section className="wrap warning" role="alert">
          {lib.error}
          {lib.conflict && (
            <>
              <p>
                Há alterações em outro dispositivo. Exporte uma cópia antes de escolher a versão a manter.
              </p>
              <button className="btn" onClick={() => lib.resolve(false)}>
                Usar a nuvem
              </button>
              <button className="btn" onClick={() => lib.resolve(true)}>
                Manter esta aba
              </button>
            </>
          )}
          <button className="btn" onClick={lib.backup}>
            Exportar cópia
          </button>
        </section>
      )}
      <main id="conteudo" tabIndex={-1}>
        {selected ? (
          <Work
            show={show}
            key={selected.id}
            item={
              selected.art !== undefined && !selected.external
                ? { ...selected, external: featured(selected.art).external }
                : selected
            }
            save={save}
            user={user}
            close={() => (location.hash = 'biblioteca')}
            remove={() => {
              if (
                confirm(
                  'Remover esta obra, seus vínculos e o progresso? Os PDFs originais e o histórico serão preservados.',
                )
              ) {
                update((d) => change(d, selected, 'Removido da biblioteca', true))
                location.hash = 'biblioteca'
              }
            }}
          />
        ) : page === 'inicio' ? (
          <>
            <section
              className="hero"
              aria-label="Destaques"
              onTouchStart={(e) => {
                start.current = e.touches[0].clientX
              }}
              onTouchEnd={(e) => {
                const dx = start.current - e.changedTouches[0].clientX
                if (Math.abs(dx) > 65) setSlide((slide + (dx > 0 ? 1 : 3)) % 4)
              }}
            >
              <div key={slide} className="visual">
                <Art id={slide} />
              </div>
              <div className="wrap">
                <div className="copy" aria-live="polite">
                  <small>Em destaque</small>
                  {heading(featured(slide))}
                  <div className="actions">
                    <button className="btn primary" onClick={() => show(featured(slide))}>
                      Ver detalhes <Icon name="arrow" />
                    </button>
                    {listButton(featured(slide))}
                  </div>
                  <div className="dots">
                    {[0, 1, 2, 3].map((id) => (
                      <button
                        key={id}
                        aria-label={'Destacar ' + works[id].title}
                        aria-pressed={id === slide}
                        onClick={() => setSlide(id)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </section>
            <div className="wrap">
              <Shelves items={db.items} show={show} home />
              {shelf(false)}
              {shelf(true)}
            </div>
          </>
        ) : (
          <div key={page} className="wrap inside">
            <small>Yomi · {user ? 'Conta Google' : 'Neste dispositivo'}</small>
            <h1>{name}</h1>
            {(page === 'animes' || books) && (
              <>
                <Manual
                  kind={kind}
                  items={db.items}
                  save={(i) => {
                    save(i, 'Cadastro manual')
                    visit(i)
                  }}
                />
                <Catalog key={kind} kind={kind} show={show} />
                <h2>Seleção do Yomi</h2>
                {cards(books ? manga : [0, ...anime], books)}
              </>
            )}
            {page === 'calendario' && (
              <Calendar
                items={db.items}
                preferredZone={db.zone}
                setZone={(zone) => update((d) => ({ ...d, zone }))}
              />
            )}
            {page === 'biblioteca' && (
              <>
                <div className="actions">
                  <a className="btn" href="#animes">
                    + Anime
                  </a>
                  <a className="btn" href="#mangas">
                    + Mangá
                  </a>
                </div>
                {!user && legacy.some((i) => !find(featured(i))) && (
                  <p className="hint">
                    Sua lista da prévia anterior está disponível.{' '}
                    <button
                      className="btn"
                      onClick={() => {
                        const missing = legacy.map(featured).filter((t) => !find(t))
                        update((d) =>
                          missing.reduce((data, t) => change(data, entry(t), 'Importado da prévia'), d),
                        )
                        clearLegacy([])
                      }}
                    >
                      Trazer títulos sem progresso fictício
                    </button>
                  </p>
                )}
                <Shelves
                  items={db.items}
                  show={show}
                  manage={(from, to) => update((db) => changeGroup(db, from, to))}
                />
              </>
            )}
            {page === 'perfil' && (
              <>
                <h2>{user?.name || 'Biblioteca local'}</h2>
                {user ? (
                  <p>
                    {user.email} · {lib.pending ? 'Salvamento pendente' : 'Conta conectada'}
                  </p>
                ) : (
                  <p>
                    Seus dados ficam neste navegador. A biblioteca da conta Google é separada da biblioteca
                    local.
                  </p>
                )}
                <div className="actions">
                  <a href="#biblioteca" className="btn primary">
                    Minha lista ({db.items.length}) <Icon name="arrow" />
                  </a>
                  <button className="btn" onClick={lib.backup}>
                    Exportar JSON
                  </button>
                  {user ? (
                    <>
                      <button className="btn" onClick={lib.sync}>
                        Sincronizar
                      </button>
                      <button className="btn" onClick={lib.logout}>
                        Sair
                      </button>
                    </>
                  ) : configured ? (
                    <button
                      className="btn"
                      onClick={() => signIn().catch((e) => alert(e.message || 'Login indisponível.'))}
                    >
                      Entrar com Google
                    </button>
                  ) : (
                    <span className="hint">Google e Supabase ainda não configurados</span>
                  )}
                </div>
                <Stats db={db} />
              </>
            )}
          </div>
        )}
      </main>
      <footer className="wrap">
        {user
          ? lib.pending
            ? 'Salvamento pendente'
            : 'Conta Google'
          : 'Biblioteca local · Dados salvos neste navegador'}{' '}
        · Yomi
      </footer>
      <dialog
        ref={dialog}
        aria-label={panel && panel !== 'search' ? panel.title : 'Pesquisar'}
        onCancel={() => open(null)}
        onClick={(e) => {
          if (e.target === dialog.current) open(null)
        }}
      >
        <div className="panel">
          <button className="tool close" aria-label="Fechar" onClick={() => open(null)}>
            <Icon name="close" />
          </button>
          {panel === 'search' ? (
            <>
              <h2>Pesquisar</h2>
              <input
                type="search"
                placeholder="Título ou gênero"
                aria-label="Título ou gênero"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {results.map((t) => (
                <button className="match" key={t.id} onClick={() => show(t)}>
                  <Cover item={t} />
                  {t.title}
                  <Icon name="arrow" />
                </button>
              ))}
              {!results.length && <p>Nenhum resultado local. Use a busca online em Animes ou Mangás.</p>}
            </>
          ) : (
            panel && (
              <>
                <div className="detail">
                  {panel.banner ? (
                    <img src={imageURL(panel.banner)} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <Cover item={panel} />
                  )}
                </div>
                {heading(panel)}
                {listButton(panel)}
                <Info key={panel.id} item={panel} show={show} />
              </>
            )
          )}
        </div>
      </dialog>
    </div>
  )
}
