import { imageURL } from '../services/endpoints'
import { useRef, useState } from 'react'
import type { Account } from '../services/account'
import { current, percent, type Title, type Entry, type Volume } from '../services/library'
import { Files } from './Files'
import { Reader } from './Reader'
import { Tracker } from './Library'
import { Cover, Info } from './Catalog'

export function Work({
  item,
  user,
  save,
  close,
  remove,
  show,
}: {
  show: (t: Title) => void
  item: Entry
  user?: Account
  save: (item: Entry, a: string) => void
  close: () => void
  remove: () => void
}) {
  const last = current(item)
  const selected = useRef(new Map<string, File>())
  const [reader, read] = useState<{ v: Volume; file?: File }>()
  const [message, tell] = useState('')
  function onSave(v: Volume) {
    const old = item.volumes.find((x) => x.id === v.id)
    if (!old) return
    const marks = old.marks.length !== v.marks.length
    const action = marks
      ? 'Marcadores atualizados'
      : v.page === v.pages
        ? 'Fim de ' + v.name
        : old.page === v.page
          ? 'Leitura retomada'
          : 'Leitura · ' + v.name
    save(
      {
        ...item,
        status: item.status === 5 ? 5 : 1,
        volumes: item.volumes.map((x) => (x.id === v.id ? v : x)),
      },
      action,
    )
  }
  return (
    <div className="wrap inside work">
      <button className="btn" onClick={close}>
        ← Biblioteca
      </button>
      {item.banner && (
        <img className="workbanner" src={imageURL(item.banner)} alt="" referrerPolicy="no-referrer" />
      )}
      <div className="worktop">
        <Cover item={item} />
        <div>
          <small>{item.kind === 'anime' ? 'Anime' : 'Mangá'}</small>
          <h1>{item.title}</h1>
          <div>
            {[
              item.author,
              item.year,
              item.genre.split(', ').slice(0, 3).join(', '),
              item.total ? item.total + (item.kind === 'anime' ? ' episódios' : ' volumes oficiais') : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
          {item.description && (
            <details>
              <summary>Sinopse</summary>
              <p>{item.description}</p>
            </details>
          )}
          <div className="actions">
            {!item.external && item.url && (
              <a href={item.url} target="_blank" rel="noreferrer">
                MyAnimeList ↗
              </a>
            )}
            {!item.external && item.trailer && (
              <a href={item.trailer} target="_blank" rel="noreferrer">
                Trailer ↗
              </a>
            )}
          </div>
        </div>
      </div>
      {item.kind === 'manga' && (
        <p>
          {item.volumes.length} arquivo(s) na biblioteca{' '}
          {last && (
            <>
              · {percent(item)}% dos arquivos lidos · {last.name}, pág. {last.page} ·{' '}
              {new Date(last.updated).toLocaleDateString('pt-BR')}
            </>
          )}
        </p>
      )}
      <Tracker
        item={item}
        save={(i, a) => {
          save(i, a)
          tell(a)
        }}
      />
      <div role="status" className="hint">
        {message}
      </div>
      {item.kind === 'manga' && (
        <Files
          choose={(folderId) => save({ ...item, folderId }, 'Pasta do Drive alterada')}
          selected={selected}
          item={item}
          user={user}
          save={(volumes, action) => save({ ...item, volumes }, action)}
          read={(v, file) => read({ v, file })}
        />
      )}
      <Info key={item.id} item={item} show={show} />
      <button className="remove" onClick={remove}>
        Remover da biblioteca
      </button>
      {reader && (
        <Reader
          key={reader.v.id}
          choices={item.volumes.filter((v) => v.driveId || selected.current.has(v.id))}
          switchTo={(v) => read({ v, file: selected.current.get(v.id) })}
          file={reader.file}
          volume={reader.v}
          onSave={onSave}
          exit={() => read(undefined)}
        />
      )}
    </div>
  )
}
