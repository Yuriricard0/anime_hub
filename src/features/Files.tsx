import { useEffect, useRef, useState } from 'react'
import type { Account } from '../services/account'
import * as drive from '../services/drive'
import { identify, sorted } from '../services/pdf'
import { reorder, type Entry, type Volume } from '../services/library'

export function Files({
  item,
  user,
  save,
  read,
  selected,
  choose,
}: {
  choose: (folder: string) => void
  selected: React.RefObject<Map<string, File>>
  item: Entry
  user?: Account
  save: (files: Volume[], action: string) => void
  read: (v: Volume, f?: File) => void
}) {
  const [ready, setReady] = useState(drive.connected)
  const [gis, loaded] = useState(false)
  const [status, tell] = useState('')
  const [busy, lock] = useState(false)
  const [quota, space] = useState('')
  const [folder, link] = useState(item.folderId || '')
  const [pending, preview] = useState<Volume[]>([])
  const [percent, setProgress] = useState(0)
  const [sending, send] = useState(false)
  const cancel = useRef<AbortController | null>(null)
  useEffect(() => {
    if (user && drive.canConnect)
      drive
        .prepareDrive()
        .then(() => loaded(true))
        .catch((e) => tell(e.message))
    return () => cancel.current?.abort()
  }, [user])
  async function run(task: () => Promise<void>) {
    if (busy) return
    lock(true)
    tell('')
    try {
      await task()
    } catch (e) {
      tell(
        cancel.current?.signal.aborted
          ? 'Envio cancelado.'
          : e instanceof Error
            ? e.message
            : 'Operação interrompida.',
      )
    } finally {
      lock(false)
      send(false)
      cancel.current = null
      setReady(drive.connected())
    }
  }
  async function connect() {
    if (!user) return
    await drive.connect(user)
    space(await drive.quota())
  }
  async function directory() {
    if (folder) return folder
    const root = await drive.directory('Mangás · Yomi', 'library')
    const sub = await drive.directory(item.title, item.id, root)
    link(sub)
    return sub
  }
  function merge(files: Volume[]) {
    const all = [...item.volumes]
    let added = 0
    for (const file of files) {
      const existing = all.find((v) => v.id === file.id)
      if (!existing) {
        all.push(file)
        added++
      } else if (file.driveId) all[all.indexOf(existing)] = { ...existing, name: file.name, size: file.size }
    }
    save(item.volumes.length ? all : sorted(all), added ? 'Volumes adicionados' : 'Biblioteca atualizada')
    tell(added + ' PDF(s) adicionado(s). Arquivos repetidos mantidos uma única vez.')
    preview([])
  }
  async function localFiles(input: File[], expected?: Volume) {
    const volumes: Volume[] = []
    for (const file of input) {
      const v = await identify(file)
      if (expected && v.id !== expected.id) throw Error('Escolha o mesmo PDF para retomar a leitura.')
      selected.current.set(v.id, file)
      volumes.push(v)
    }
    if (!expected) merge(volumes)
    if (volumes.length === 1) {
      const v = item.volumes.find((x) => x.id === volumes[0].id) || volumes[0]
      read(v, input[0])
    }
  }
  async function upload(files: File[]) {
    if (!files.length) return
    if (!confirm('Enviar ' + files.length + ' arquivo(s) para a pasta deste mangá no seu Google Drive?'))
      return
    send(true)
    setProgress(0)
    const ctl = new AbortController()
    cancel.current = ctl
    const id = await directory()
    const found = await drive.listFolder(id)
    const done: Volume[] = []
    try {
      for (const [i, file] of files.entries()) {
        ctl.signal.throwIfAborted()
        tell(i + 1 + ' de ' + files.length + ' · ' + file.name)
        const duplicate = [...found, ...done].find((v) => v.name === file.name && v.size === file.size)
        if (
          duplicate &&
          !confirm('Já existe um arquivo com mesmo nome e tamanho. Enviar outra cópia de ' + file.name + '?')
        )
          continue
        done.push(await drive.upload(file, id, (n) => setProgress((i * 100 + n) / files.length), ctl.signal))
      }
    } finally {
      if (done.length) merge(done)
    }
  }
  function picker(label: string, action: (files: File[]) => Promise<void>, multiple = true) {
    return (
      <label className="btn file">
        {label}
        <input
          type="file"
          aria-label={label}
          accept=".pdf,application/pdf"
          disabled={busy}
          multiple={multiple}
          onChange={(e) => {
            const files = Array.from(e.target.files || [])
            e.target.value = ''
            if (files.length) void run(() => action(files))
          }}
        />
      </label>
    )
  }
  return (
    <section className="files">
      <h2>Volumes e capítulos</h2>
      <div
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const files = Array.from(e.dataTransfer.files)
          if (files.length) void run(() => localFiles(files))
        }}
      >
        {picker('Abrir PDF local', localFiles)}
        <p className="hint">
          Ou arraste PDFs aqui. O conteúdo fica apenas na memória. Ao voltar, selecione o mesmo arquivo para
          continuar.
        </p>
      </div>
      {!user ? (
        <p className="hint">Entre com Google no perfil para usar o Drive.</p>
      ) : !drive.canConnect ? (
        <p>Falta configurar o cliente Google.</p>
      ) : !ready ? (
        <button className="btn" disabled={!gis || busy} onClick={() => run(connect)}>
          Conectar Google Drive
        </button>
      ) : (
        <>
          <div className="actions">
            {picker('Enviar ao Drive', upload)}
            {drive.canPick && (
              <button
                className="btn"
                disabled={busy}
                onClick={() => run(async () => preview(await drive.pick()))}
              >
                Selecionar no Drive
              </button>
            )}
            {drive.canPick && (
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const id = await drive.pickFolder()
                    if (
                      !id ||
                      !confirm(
                        'Usar esta pasta privada como destino de novos PDFs desta obra? Arquivos anteriores não serão movidos.',
                      )
                    )
                      return
                    const list = await drive.listFolder(id)
                    link(id)
                    choose(id)
                    preview(list)
                    tell(list.length + ' PDF(s) acessível(is). Caso falte algum, use Selecionar no Drive.')
                  })
                }
              >
                Escolher pasta
              </button>
            )}
            <button
              className="btn"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (!folder && !confirm('Localizar ou criar a pasta desta obra no Drive?')) return
                  const list = await drive.listFolder(await directory())
                  preview(list)
                  tell(list.length + ' PDF(s) acessível(is) na pasta.')
                })
              }
            >
              Atualizar biblioteca
            </button>
            {folder && (
              <a
                target="_blank"
                rel="noreferrer"
                href={'https://drive.google.com/drive/folders/' + encodeURIComponent(folder)}
              >
                Abrir pasta ↗
              </a>
            )}
          </div>
          <p className="hint">{quota}</p>
        </>
      )}
      {sending && (
        <>
          <progress value={percent} max={100} />
          <button className="btn" onClick={() => cancel.current?.abort()}>
            Cancelar envio
          </button>
        </>
      )}
      <div role="status">{status}</div>
      {!!pending.length && (
        <div className="drop">
          {pending.map((v) => (
            <div key={v.id}>{v.name}</div>
          ))}
          <button className="btn" onClick={() => merge(pending)}>
            Vincular arquivos
          </button>
          <button className="btn" onClick={() => preview([])}>
            Cancelar
          </button>
        </div>
      )}
      {item.volumes.length > 1 && (
        <button
          className="btn"
          disabled={busy}
          onClick={() => save(sorted(item.volumes), 'Arquivos ordenados')}
        >
          Ordenar por número
        </button>
      )}
      {item.volumes.map((v, index) => (
        <div key={v.id} className="volume">
          <b>{v.name}</b>
          <select
            aria-label={'Tipo de ' + v.name}
            value={v.unit || 'other'}
            onChange={(e) =>
              save(
                item.volumes.map((x) =>
                  x.id === v.id ? { ...x, unit: e.target.value as Volume['unit'] } : x,
                ),
                'Tipo de arquivo editado',
              )
            }
          >
            <option value="other">PDF</option>
            <option value="volume">Volume</option>
            <option value="chapter">Capítulo</option>
          </select>
          {item.volumes.length > 1 && (
            <div className="actions">
              {[-1, 1].map((step) => (
                <button
                  key={step}
                  disabled={busy || index + step < 0 || index + step >= item.volumes.length}
                  onClick={() => save(reorder(item.volumes, index, step), 'Ordem alterada')}
                >
                  {step < 0 ? 'Subir' : 'Descer'}
                </button>
              ))}
            </div>
          )}
          <span>
            {(v.size / 1048576).toFixed(1)} MB ·{' '}
            {v.page ? 'Pág. ' + v.page + ' de ' + v.pages : 'Não iniciado'}
          </span>
          {v.driveId || selected.current.has(v.id) ? (
            <button
              className="btn primary"
              disabled={busy || (!!v.driveId && !ready)}
              onClick={() => read(v, selected.current.get(v.id))}
            >
              {v.page ? 'Continuar' : 'Ler'}
            </button>
          ) : (
            picker('Retomar com PDF', (files) => localFiles(files, v), false)
          )}
          {v.driveId && (
            <a
              href={'https://drive.google.com/open?id=' + encodeURIComponent(v.driveId)}
              target="_blank"
              rel="noreferrer"
            >
              Drive ↗
            </a>
          )}
          <button
            disabled={busy}
            onClick={() => {
              const name = prompt('Nome na biblioteca', v.name)?.trim()
              if (name)
                save(
                  item.volumes.map((x) => (x.id === v.id ? { ...x, name } : x)),
                  'Volume renomeado',
                )
            }}
          >
            Renomear
          </button>
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  'Remover o vínculo, a página e os marcadores deste volume? O PDF original será preservado.',
                )
              )
                save(
                  item.volumes.filter((x) => x.id !== v.id),
                  'Volume desvinculado',
                )
            }}
          >
            Desvincular
          </button>
        </div>
      ))}
    </section>
  )
}
