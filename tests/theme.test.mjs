import test from 'node:test'
import assert from 'node:assert/strict'
import { readTheme, initialTheme } from '../src/config/theme.ts'

for (const [stored, expected] of [[null,'paper'],['ink','ink'],['paper','paper'],['unknown','paper']]) {
  test('Tema salvo ' + stored, () => {
    assert.equal(readTheme({getItem: key => key === 'yomi.theme' ? stored : null}), expected)
  })
}
test('Sem acesso a window', () => assert.equal(initialTheme(),'paper'))
