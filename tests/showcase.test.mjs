import { test } from 'node:test'
import assert from 'node:assert/strict'
import { search, anime, manga, works } from '../src/config/showcase.ts'
test('Pesquisa sem acentos e sem distinguir maiúsculas', () => {
  assert.deepEqual(search('  ACAO '), [0])
  assert.deepEqual(search('friEREN'), [3])
  assert.deepEqual(search('inexistente'), [])
})
test('A seleção é organizada por tipo e não simula progresso', () => {
  assert.equal(new Set([0, ...anime, ...manga]).size, works.length)
  assert(works.every((w) => !('progress' in w)))
  assert.equal(search('').length, works.length)
})
