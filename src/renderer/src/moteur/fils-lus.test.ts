import { describe, expect, it } from 'vitest'
import type { ActiviteAgent, EtatAgent, EtatMission } from '@shared/contrat'
import {
  avecFilLu,
  estNonLu,
  relireFilsLus,
  signalDuFil,
  signalDuGroupe,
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

describe('signal d’un fil et de son groupe replié', () => {
  const fil = { id: 'a', modifieLe: '2026-12-06T00:00:00.000Z', participants: ['claude'] }
  const etats = (activite: ActiviteAgent, filId: string | null): Record<string, EtatAgent> => ({
    claude: { activite, filId, detail: null }
  })
  const libre = etats('libre', null)
  const mission = (etat: EtatMission): Parameters<typeof signalDuFil>[2] => [
    { filOrigineId: 'a', filId: 'm', agentId: 'jim', etat }
  ]

  it('signale une réponse non lue une fois l’agent libre, ou occupé dans un autre fil', () => {
    expect(signalDuFil(fil, libre, [], lus, undefined)).toBe('non_lu')
    expect(signalDuFil(fil, etats('travaille', 'autre'), [], lus, undefined)).toBe('non_lu')
    expect(signalDuFil(fil, libre, [], lus, 'a')).toBe('calme')
  })

  it('montre le travail en cours, même quand l’agent est aussi pris ailleurs', () => {
    expect(signalDuFil(fil, etats('travaille', 'a'), [], lus, undefined)).toBe('travaille')
    const deuxFils: Record<string, EtatAgent> = {
      claude: {
        activite: 'travaille',
        filId: 'autre',
        detail: null,
        ailleurs: [{ filId: 'a', activite: 'travaille' }]
      }
    }
    expect(signalDuFil(fil, deuxFils, [], lus, undefined)).toBe('travaille')
  })

  it('compte les missions en cours parties du fil', () => {
    expect(signalDuFil(fil, libre, mission('en_cours'), lus, undefined)).toBe('travaille')
    expect(signalDuFil(fil, libre, mission('livree'), lus, undefined)).toBe('non_lu')
    const jimAttend: Record<string, EtatAgent> = {
      jim: { activite: 'attend_accord', filId: 'm', detail: null }
    }
    expect(signalDuFil(fil, jimAttend, mission('en_cours'), lus, 'a')).toBe('attend_accord')
  })

  it('garde une question posée jusqu’à la réponse, fil ouvert ou travail en cours compris', () => {
    const question = { ...fil, attendReponse: true }
    expect(signalDuFil(question, libre, [], lus, 'a')).toBe('attend_reponse')
    expect(signalDuFil(question, etats('travaille', 'a'), [], lus, 'a')).toBe('attend_reponse')
    expect(signalDuFil(question, etats('attend_accord', 'a'), [], lus, 'a')).toBe('attend_accord')
  })

  it('remonte le plus pressant sur un groupe replié', () => {
    expect(signalDuGroupe(['non_lu', 'calme', 'attend_reponse'])).toBe('attend_reponse')
    expect(signalDuGroupe(['travaille', 'non_lu'])).toBe('non_lu')
    expect(signalDuGroupe([])).toBe('calme')
  })
})
