import { useEffect, useState } from 'react'
import { countdown, dayKey, match, month, schedule, shift, week, type Airing } from '../services/calendar'
import { resolveZone, type Entry } from '../services/library'

export function Calendar({
  items,
  preferredZone,
  setZone,
}: {
  items: Entry[]
  preferredZone?: string
  setZone: (z: string) => void
}) {
  const zone = resolveZone(preferredZone)
  const [now, tick] = useState(Date.now)
  const today = dayKey(new Date(now), zone)
  const [date, select] = useState(today)
  const [mode, set] = useState<'Dia' | 'Semana' | 'Mês'>('Semana')
  const [events, fill] = useState<Airing[]>([])
  const [error, tell] = useState('')
  const [filter, scope] = useState('Tudo')
  const [online, load] = useState(false)
  const [progress, update] = useState('')
  const keys = mode === 'Dia' ? [date] : mode === 'Semana' ? week(date) : month(date)
  const first = keys[0]
  const visible = events.filter(
    (e) =>
      filter === 'Tudo' ||
      items.some((i) => match(i, e) && (filter === 'Favoritos' ? i.favorite : [1, 5].includes(i.status))),
  )
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    fill([])
    tell('')
    update('')
    if (!online) return
    const ctl = new AbortController()
    update('Consultando a grade…')
    schedule(keys, zone, ctl.signal, (data, count, total) => {
      if (!ctl.signal.aborted) {
        fill(data)
        update(count === total ? '' : 'Consultando a grade · ' + count + '/' + total)
      }
    }).catch(() => {
      if (!ctl.signal.aborted) {
        tell('Consulta incompleta. Confira a conexão e tente de novo.')
        update('')
      }
    })
    return () => ctl.abort()
  }, [online, first, mode, zone])
  const display = (s: string) =>
    new Date(s + 'T12:00:00Z').toLocaleDateString('pt-BR', {
      timeZone: 'UTC',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
  function move(n: number) {
    select(
      mode === 'Mês' ? shift(n < 0 ? first : keys.at(-1)!, n) : shift(date, n * (mode === 'Dia' ? 1 : 7)),
    )
  }
  return (
    <section className="agenda">
      <div className="actions">
        {(['Dia', 'Semana', 'Mês'] as const).map((m) => (
          <button className="btn" key={m} aria-pressed={mode === m} onClick={() => set(m)}>
            {m}
          </button>
        ))}
        <select value={filter} aria-label="Filtrar agenda" onChange={(e) => scope(e.target.value)}>
          {['Tudo', 'Acompanhando', 'Favoritos'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Fuso horário"
          value={zone}
          onChange={(e) => {
            const next = e.target.value
            if (date === today) select(dayKey(new Date(now), next))
            setZone(next)
          }}
        >
          {[
            ...new Set([
              zone,
              Intl.DateTimeFormat().resolvedOptions().timeZone,
              'America/Sao_Paulo',
              'America/Manaus',
              'America/Rio_Branco',
              'America/Noronha',
              'Asia/Tokyo',
              'Europe/Lisbon',
              'UTC',
            ]),
          ].map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </div>
      <div className="row mt-6">
        <button className="tool" aria-label={mode + ' anterior'} onClick={() => move(-1)}>
          ‹
        </button>
        <h2>
          {new Date(date + 'T12:00:00Z').toLocaleDateString('pt-BR', {
            timeZone: 'UTC',
            month: 'long',
            year: 'numeric',
          })}
        </h2>
        <button
          className="tool"
          aria-label={(mode === 'Semana' ? 'Próxima ' : 'Próximo ') + mode.toLowerCase()}
          onClick={() => move(1)}
        >
          ›
        </button>
      </div>
      {mode !== 'Dia' && (
        <div className="week">
          {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((w) => (
            <span key={w}>{w}</span>
          ))}
          {keys.map((d, i) => (
            <button
              key={d}
              style={i === 0 ? { gridColumnStart: week(d).indexOf(d) + 1 } : undefined}
              className={d === today ? 'today' : ''}
              aria-label={display(d)}
              aria-pressed={d === date}
              onClick={() => select(d)}
            >
              <b>{Number(d.slice(8))}</b>
              {visible.some((e) => e.local === d) && '●'}
            </button>
          ))}
        </div>
      )}
      <div className="actions">
        <input
          type="date"
          aria-label="Escolher data"
          min="1900-01-01"
          max="2100-12-31"
          value={date}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) select(e.target.value)
          }}
        />
        <button className="btn" onClick={() => select(today)}>
          Hoje
        </button>
        <button className="btn primary" onClick={() => load(!online)}>
          {online ? 'Fechar grade' : 'Consultar grade'}
        </button>
      </div>
      <p className="hint">
        Animações da TV japonesa · Horários previstos no fuso escolhido. Dados de{' '}
        <a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer">
          TVmaze
        </a>{' '}
        ·{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
          CC BY-SA
        </a>
        . Filtros pessoais usam correspondência de títulos.
      </p>
      <div role="status">{error || progress}</div>
      {online && (
        <>
          <h3>{display(date)}</h3>
          {!error && !progress && !visible.some((e) => e.local === date) && (
            <p>Sem horários disponíveis para esta data e filtro.</p>
          )}
          {visible
            .filter((e) => e.local === date)
            .map((e) => (
              <a className="event" href={e.url} key={e.id} target="_blank" rel="noreferrer">
                <strong>
                  {new Date(e.at).toLocaleTimeString('pt-BR', {
                    timeZone: zone,
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </strong>
                <div>
                  <b>{e.title}</b>
                  <br />
                  {[
                    e.season ? 'Temporada ' + e.season : null,
                    e.episode ? 'Episódio ' + e.episode : null,
                    e.channel,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                <span>{countdown(e.at, now)} ↗</span>
              </a>
            ))}
        </>
      )}
    </section>
  )
}
