import { describe, expect, it } from 'vitest'
import type { DemandeAccord, EtatAgent, Mission } from '@shared/contrat'
import { dureeEcoulee, missionsSuivies } from './missions-en-cours'

const MAINTENANT = Date.parse('2026-12-08T12:00:00Z')

function mission(id: string, changement: Partial<Mission> = {}): Mission {
  return {
    id,
    titre: `Mission ${id}`,
    consigne: '',
    agentId: 'lea',
    projetId: 'p',
    filOrigineId: 'origine',
    filId: `fil-${id}`,
    toucheInterface: false,
    etat: 'en_cours',
    debut: '2026-12-08T11:00:00Z',
    fin: null,
    compteRendu: null,
    coutUsd: 0,
    ...changement
  }
}

const OCCUPEE: Record<string, EtatAgent> = {
  lea: { activite: 'travaille', filId: 'ailleurs', detail: null },
  jim: { activite: 'travaille', filId: 'fil-b', detail: null }
}

function demande(missionId: string | null, filId: string | null): DemandeAccord {
  return {
    id: 'd',
    agentId: 'lea',
    projetId: 'p',
    filId,
    missionId,
    motif: 'suppression',
    resume: '',
    detail: '',
    date: '2026-12-08T11:30:00Z'
  }
}

describe('missions montrées sur l’accueil', () => {
  it('trie : accord attendu, en cours, en file, échouée, livrée ; les plus récentes d’abord', () => {
    const missions = [
      mission('livree', { etat: 'livree', fin: '2026-12-08T11:50:00Z' }),
      mission('echouee', { etat: 'echouee', fin: '2026-12-08T10:00:00Z' }),
      mission('enfile', { agentId: 'kelly' }),
      mission('ancienne', { debut: '2026-12-08T09:00:00Z' }),
      mission('recente', { debut: '2026-12-08T11:45:00Z', agentId: 'jim' }),
      mission('accord')
    ]
    const suivies = missionsSuivies(missions, [demande('accord', null)], OCCUPEE, MAINTENANT)
    expect(suivies.map((s) => [s.mission.id, s.etat])).toEqual([
      ['accord', 'attend_accord'],
      ['recente', 'en_cours'],
      ['ancienne', 'en_cours'],
      ['enfile', 'en_file'],
      ['echouee', 'echouee'],
      ['livree', 'livree']
    ])
  })

  it('reconnaît un accord attendu par le fil de la mission', () => {
    const [suivie] = missionsSuivies([mission('a')], [demande(null, 'fil-a')], OCCUPEE, MAINTENANT)
    expect(suivie.etat).toBe('attend_accord')
  })

  it('date une mission qui court par son début, une mission finie par sa fin', () => {
    const suivies = missionsSuivies(
      [mission('a'), mission('b', { etat: 'livree', fin: '2026-12-08T11:58:00Z' })],
      [],
      OCCUPEE,
      MAINTENANT
    )
    expect(suivies.map((s) => s.depuis)).toEqual(['2026-12-08T11:00:00Z', '2026-12-08T11:58:00Z'])
  })

  it('écarte les missions finies depuis plus d’un jour et les interrompues', () => {
    const suivies = missionsSuivies(
      [
        mission('vieille', { etat: 'livree', fin: '2026-12-07T11:00:00Z' }),
        mission('arretee', { etat: 'interrompue', fin: '2026-12-08T11:59:00Z' }),
        mission('vieille-en-cours', { debut: '2026-12-01T09:00:00Z' })
      ],
      [],
      OCCUPEE,
      MAINTENANT
    )
    expect(suivies.map((s) => s.mission.id)).toEqual(['vieille-en-cours'])
  })
})

describe('durée écoulée', () => {
  it('se lit en minutes, en heures et minutes, puis en jours', () => {
    expect(dureeEcoulee('2026-12-08T11:59:30Z', MAINTENANT)).toBe('< 1 min')
    expect(dureeEcoulee('2026-12-08T11:48:00Z', MAINTENANT)).toBe('12 min')
    expect(dureeEcoulee('2026-12-08T10:55:00Z', MAINTENANT)).toBe('1 h 05')
    expect(dureeEcoulee('2026-12-06T10:00:00Z', MAINTENANT)).toBe('2 j')
  })
})
