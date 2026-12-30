import type { Theme } from '../config/theme'

export function ThemeButton({theme, onChange}: {theme: Theme, onChange: (value: Theme) => void}) {
  const light = theme === 'paper'
  return <button onClick={() => onChange(light ? 'ink' : 'paper')}>
    <span aria-hidden="true">{light ? '◐' : '☀'}</span> {light ? 'Modo escuro' : 'Modo claro'}
  </button>
}
