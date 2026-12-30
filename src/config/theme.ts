export type Theme = 'paper' | 'ink'

export function readTheme(storage: Pick<Storage, 'getItem'>): Theme {
  return storage.getItem('yomi.theme') === 'ink' ? 'ink' : 'paper'
}

export function initialTheme(): Theme {
  try { return readTheme(window.localStorage) } catch { return 'paper' }
}
