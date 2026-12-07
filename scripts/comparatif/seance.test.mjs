import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { arbitre } from './seance.mjs'

const dossier = join(tmpdir(), 'comparatif-essai')
const decider = arbitre(dossier)

test('une écriture dans le dossier de la séance est autorisée', async () => {
  const entree = { file_path: join(dossier, 'src', 'creneaux.mjs') }
  assert.deepEqual(await decider('Write', entree), { behavior: 'allow', updatedInput: entree })
  assert.equal((await decider('Edit', { file_path: 'src/creneaux.mjs' })).behavior, 'allow')
})

test('une écriture hors du dossier de la séance est refusée', async () => {
  const dehors = [
    join(dossier, '..', 'ailleurs.txt'),
    join(`${dossier}-voisin`, 'fichier.txt'),
    join(tmpdir(), '..', 'fichier.txt')
  ]
  for (const file_path of dehors) {
    assert.equal((await decider('Write', { file_path })).behavior, 'deny', file_path)
  }
  assert.equal((await decider('Edit', {})).behavior, 'deny')
})

test('la lecture et les commandes ne sont pas arrêtées', async () => {
  assert.equal(
    (await decider('Read', { file_path: join(tmpdir(), 'ailleurs.txt') })).behavior,
    'allow'
  )
  assert.equal((await decider('Bash', { command: 'node --test' })).behavior, 'allow')
})
