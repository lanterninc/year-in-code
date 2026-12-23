import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { animalFor, ANIMALS } from '../../skills/year-in-code/scripts/lib/animals.mjs'

test('picks by first letter', () => {
  const taken = new Set()
  assert.deepEqual(animalFor('Sam', taken), { id: 'seal', name: 'Seal' })
  taken.add('seal')
  assert.equal(animalFor('Sam', taken).id, 'shark')
  taken.add('shark')
  assert.equal(animalFor('Sam', taken).name, 'Seal 2')
  assert.equal(animalFor('Sam', taken).name, 'Seal 3')
})

test('strips accents and case', () => {
  assert.equal(animalFor('Élodie', new Set()).id, 'elephant')
})

test('falls back to dodo', () => {
  assert.equal(animalFor('李', new Set()).id, 'dodo')
})

test('every animal in the table has a picture file', () => {
  const animals = Object.values(ANIMALS).flat()
  assert.equal(animals.length, 52)
  for (const { id } of [...animals, { id: 'dodo' }]) {
    const file = new URL(`../../skills/year-in-code/assets/animals/${id}.svg`, import.meta.url)
    assert.match(readFileSync(file, 'utf8'), /<svg\b/, id)
  }
})
