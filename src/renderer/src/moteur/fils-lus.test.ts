import { describe, expect, it } from 'vitest'
import type { ActiviteAgent, EtatAgent } from '@shared/contrat'
import {
  avecFilLu,
  estNonLu,
  relireFilsLus,
  signalDuFil,
  signalDuProjet,
  type FilsLus
} from './fils-lus'

const DEPART = '2026-12-01T00:00:00.000Z'
const lus: FilsLus = { depuis: DEPART, vus: { a: '2026-12-05T00:00:00.000Z' } }

describe('fils non lus', () => {
  it('compare à la dernière ouverture, ou au départ pour un fil jamais ouvert', () => {
    expect(estNonLu({ id: 'a', modifieLe: '2026-12-05T00:00:00.000Z' }, lus)).toBe(false)
    expect(estNonLu({ id: 'a', modifieLe: '2026-12-06T00:00:00.000Z' }, lus)).toBe(true)
    expect(estNonLu({ id: 'b', modifieLe: '2026-11-30T00:00:00.000Z' }, lus)).toBe(false)
    expect(estNonLu({ id: 'b', modifieLe: '2026-12-02T00:00:00.000Z' }, lus)).toBe(true)
  })

  it('marque un fil lu sans revenir en arrière', () => {
    const fil = { id: 'a', modifieLe: '2026-12-06T00:00:00.000Z' }
    const apres = avecFilLu(lus, fil)
    expect(estNonLu(fil, apres)).toBe(false)
    expect(avecFilLu(apres, { id: 'a', modifieLe: DEPART })).toBe(apres)
  })

  it('repart à neuf d’une valeur abîmée', () => {
    expect(relireFilsLus('{cassé', DEPART)).toEqual({ depuis: DEPART, vus: {} })
    expect(relireFilsLus('{"depuis":3}', DEPART)).toEqual({ depuis: DEPART, vus: {} })
    expect(relireFilsLus(JSON.stringify(lus), 'x')).toEqual(lus)
  })
})

describe('signal d’un fil et de son projet replié', () => {
  const fil = { id: 'a', modifieLe: '2026-12-06T00:00:00.000Z', participants: ['claude'] }
  const etats = (activite: ActiviteAgent, filId: string | null): Record<string, EtatAgent> => ({
    claude: { activite, filId, detail: null }
  })

  it('signale une réponse non lue une fois l’agent libre, ou occupé dans un autre fil', () => {
    expect(signalDuFil(fil, etats('libre', null), lus, undefined)).toBe('non_lu')
    expect(signalDuFil(fil, etats('travaille', 'autre'), lus, undefined)).toBe('non_lu')
    expect(signalDuFil(fil, etats('travaille', 'a'), lus, undefined)).toBeNull()
  })

  it('signale un accord attendu, mais rien pour le fil ouvert', () => {
    expect(signalDuFil(fil, etats('attend_accord', 'a'), lus, 'autre')).toBe('attend_accord')
    expect(signalDuFil(fil, etats('attend_accord', 'a'), lus, 'a')).toBeNull()
    expect(signalDuFil(fil, etats('libre', null), lus, 'a')).toBeNull()
  })

  it('fait passer l’accord attendu avant le fil non lu', () => {
    expect(signalDuProjet(['non_lu', null, 'attend_accord'])).toBe('attend_accord')
    expect(signalDuProjet([null, 'non_lu'])).toBe('non_lu')
    expect(signalDuProjet([null])).toBeNull()
  })
})
