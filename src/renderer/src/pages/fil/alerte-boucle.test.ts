import { describe, expect, it } from 'vitest'
import type { AlerteBoucle, Message } from '@shared/contrat'
import { commandeAbregee, messageDeLAlerte } from './alerte-boucle'

const ALERTE: AlerteBoucle = {
  agentId: 'lea',
  filId: 'f1',
  missionId: null,
  commande: 'npm test',
  echecs: 3,
  date: '2026-12-08T10:00:00.000Z'
}

function message(id: string, texte: string, date: string, application = true): Message {
  return {
    id,
    filId: 'f1',
    auteur: application ? { type: 'application' } : { type: 'agent', agentId: 'lea' },
    texte,
    pieces: [],
    actions: [],
    etat: 'termine',
    date,
    coutUsd: null
  }
}

describe('commande abrégée', () => {
  it('met la commande sur une ligne et la coupe', () => {
    expect(commandeAbregee('npm   test\n--run')).toBe('npm test --run')
    expect(commandeAbregee('abcdefghij', 5)).toBe('abcd…')
  })
})

describe("message de l'alerte", () => {
  it("trouve le dernier message de l'application qui cite la commande", () => {
    const messages = [
      message('vieux', '⚠️ Léa : `npm test`', '2026-12-07T10:00:00.000Z'),
      message('agent', 'npm test', '2026-12-08T10:00:01.000Z', false),
      message('alerte', '⚠️ Léa a relancé 3 fois : `npm test`.', '2026-12-08T10:00:00.050Z')
    ]
    expect(messageDeLAlerte(messages, ALERTE)?.id).toBe('alerte')
  })

  it('ne prend pas une alerte plus ancienne sur la même commande', () => {
    const messages = [message('vieux', '`npm test`', '2026-12-07T10:00:00.000Z')]
    expect(messageDeLAlerte(messages, ALERTE)).toBeUndefined()
  })
})
