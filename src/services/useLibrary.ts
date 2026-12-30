import { useEffect, useRef, useState } from 'react'
import { configured, callback, disconnect, pull, push, type Account } from './account'
import { empty, local, type Library } from './library'

function load() {
  try {
    return { db: local(), error: '' }
  } catch {
    return {
      db: empty(),
      error: 'Falha ao ler a biblioteca local. Gravação desativada para preservar os dados.',
    }
  }
}
export function useLibrary() {
  const [initial] = useState(load)
  const [db, render] = useState(initial.db)
  const live = useRef(db)
  const [user, setUser] = useState<Account>()
  const [error, report] = useState(initial.error)
  const [pending, setPending] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [loading, setLoading] = useState(configured)
  const version = useRef(0)
  const dirty = useRef(false)
  const busy = useRef(false)
  const localBlocked = useRef(false)
  function apply(data: Library) {
    live.current = data
    render(data)
  }
  function update(fn: (d: Library) => Library) {
    if (loading || (!user && initial.error)) return
    const next = fn(live.current)
    if (next === live.current) return
    if (!user) {
      if (localBlocked.current) {
        report('Alterações mantidas só nesta aba. Exporte uma cópia antes de recarregar.')
        apply(next)
        return
      }
      try {
        localStorage.setItem('yomi.personal.v1', JSON.stringify(next))
        report('')
      } catch {
        report('Armazenamento local indisponível. Exporte uma cópia antes de sair.')
      }
    } else {
      dirty.current = true
      setPending(true)
    }
    apply(next)
  }
  useEffect(() => {
    let active = true
    callback()
      .then(async (account) => {
        if (!account || !active) return
        let row = await pull()
        if (!active) return
        if (!row) {
          // A conta começa separada da biblioteca local, inclusive no primeiro acesso.
          const blank = empty()
          const revision = await push(0, blank)
          row = revision === null ? await pull() : { revision, data: blank }
          if (!active) return
          if (!row) throw Error('Não foi possível iniciar a biblioteca da conta.')
        }
        version.current = row?.revision || 0
        apply(row?.data || empty())
        report('')
        setUser(account)
      })
      .catch((e) => {
        report(e.message)
        void disconnect().catch(() => {})
      })
      .finally(() => setLoading(false))
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    if (user || loading || initial.error) return
    function applyOtherTab(event: StorageEvent) {
      if (event.key !== 'yomi.personal.v1' || event.storageArea !== localStorage) return
      try {
        const data = local()
        if (JSON.stringify(data) === JSON.stringify(live.current)) return
        if (
          localBlocked.current ||
          document.querySelector('.reader, .tracker details[open], .manual[open], .files progress')
        ) {
          localBlocked.current = true
          report(
            'A biblioteca foi alterada em outra aba. Exporte uma cópia e recarregue para obter as alterações antes de editar.',
          )
          return
        }
        apply(data)
      } catch {
        localBlocked.current = true
        report('Falha ao carregar as mudanças de outra aba. Exporte seus dados e recarregue.')
      }
    }
    window.addEventListener('storage', applyOtherTab)
    return () => window.removeEventListener('storage', applyOtherTab)
  }, [user, loading])
  async function sync() {
    if (!user || busy.current || conflict || loading) return
    if (
      !dirty.current &&
      document.querySelector('.reader, .tracker details[open], .manual[open], .files progress')
    )
      return
    busy.current = true
    try {
      const snapshot = live.current
      if (dirty.current) {
        const revision = await push(version.current, snapshot)
        if (revision === null) {
          setConflict(true)
          return
        }
        version.current = revision
        if (snapshot === live.current) {
          dirty.current = false
          setPending(false)
        }
      } else {
        const row = await pull()
        if (row && row.revision > version.current) {
          if (dirty.current) {
            setConflict(true)
            return
          }
          version.current = row.revision
          apply(row.data)
        }
      }
      report('')
    } catch {
      report('Falha na sincronização. Mantenha a aba aberta ou exporte os dados.')
    } finally {
      busy.current = false
    }
  }
  useEffect(() => {
    if (!user) return
    const refresh = () => {
      if (!document.hidden || dirty.current) void sync()
    }
    const timer = setInterval(refresh, 20000)
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [user, conflict])
  useEffect(() => {
    if (!user || !pending || conflict) return
    const timer = setTimeout(sync, 450)
    return () => clearTimeout(timer)
  }, [db, user, pending, conflict])
  async function resolve(keep: boolean) {
    if (
      !confirm(
        keep
          ? 'Substituir os dados da nuvem pelos desta aba?'
          : 'Descartar as mudanças desta aba e carregar os dados da nuvem?',
      )
    )
      return
    setLoading(true)
    try {
      const row = await pull()
      version.current = row?.revision || 0
      if (!keep) {
        apply(row?.data || empty())
        dirty.current = false
        setPending(false)
      }
      setConflict(false)
    } catch {
      report('Não foi possível carregar a versão remota.')
    } finally {
      setLoading(false)
    }
  }
  async function logout() {
    if (busy.current || dirty.current) {
      report('Aguarde a sincronização antes de sair.')
      return
    }
    setLoading(true)
    try {
      await disconnect()
    } catch {
      alert('Sessão local encerrada. Confira as sessões ativas da conta.')
    }
    location.replace(location.pathname + '#perfil')
    location.reload()
  }
  function backup() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(live.current, null, 2)], { type: 'application/json' }),
    )
    a.download = 'yomi-' + new Date().toISOString().slice(0, 10) + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1500)
  }
  return { db, user, loading, update, error, conflict, resolve, pending, sync, logout, backup }
}
