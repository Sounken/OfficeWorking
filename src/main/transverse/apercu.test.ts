import { describe, expect, it } from 'vitest'
import type { Agent, DemandeAccord, Fil, Message, Mission, Projet } from '@shared/contrat'
import {
  FILS_PAR_PROJET,
  REPONSE_MAX,
  abreger,
  presenterApplication,
  presenterMessages,
  type Situation
} from './apercu'

const projet = (id: string, nom: string): Projet => ({
  id,
  nom,
  chemin: `C:\\Projets\\${nom}`,
  ajouteLe: ''
})
const fil = (id: string, projetId: string, jour = 1): Fil => ({
  id,
  type: 'direct',
  projetId,
  titre: `Titre ${id}`,
  participants: ['claude'],
  budgetTours: 0,
  creeLe: '2026-12-01T09:00:00Z',
  modifieLe: `2026-12-${String(jour).padStart(2, '0')}T09:00:00Z`
})
const message = (filId: string, texte: string): Message => ({
  id: `${filId}-${texte}`,
  filId,
  auteur: { type: 'agent', agentId: 'claude' },
  texte,
  pieces: [],
  actions: [],
  etat: 'termine',
  date: '2026-12-02T09:00:00Z',
  coutUsd: null
})
const mission = (filId: string, filOrigineId: string): Mission =>
  ({
    id: 'm1',
    titre: 'Relire le module',
    agentId: 'jim',
    projetId: 'p1',
    filId,
    filOrigineId,
    etat: 'en_cours',
    debut: '2026-12-02T09:00:00Z'
  }) as Mission

function situation(changement: Partial<Situation> = {}): Situation {
  return {
    projets: [projet('p1', 'Tracendo'), projet('p2', 'AnaCheck')],
    fils: [],
    missions: [],
    equipe: [
      { id: 'claude', nom: 'Claude' },
      { id: 'jim', nom: 'Jim' }
    ] as Agent[],
    accords: [],
    enTour: () => false,
    enFile: () => 0,
    messages: () => [],
    questionnaireSansReponse: () => false,
    ...changement
  }
}

describe("vue d'ensemble de l'application", () => {
  it('dit ce qui attend l’utilisateur, ce qui travaille et ce qui est au repos', () => {
    const texte = presenterApplication(
      situation({
        fils: [fil('a', 'p1'), fil('b', 'p1'), fil('c', 'p2'), fil('d', 'p2')],
        accords: [{ filId: 'a', resume: 'supprimer le dossier build' } as DemandeAccord],
        enTour: (id) => id === 'a' || id === 'b',
        enFile: (id) => (id === 'b' ? 2 : 0),
        questionnaireSansReponse: ({ id }) => id === 'c'
      })
    )
    const etat = (id: string): string =>
      texte.split('\n')[texte.split('\n').findIndex((ligne) => ligne.includes(`fil ${id}`)) + 1]
    expect(etat('a')).toContain("ATTEND L'ACCORD de l'utilisateur : supprimer le dossier build")
    expect(etat('a')).not.toContain('un agent y travaille')
    expect(etat('b')).toContain("un agent y travaille ; 2 message(s) de l'utilisateur en file")
    expect(etat('c')).toContain('QUESTIONNAIRE SANS RÉPONSE')
    expect(etat('d')).toContain('au repos')
  })

  it('montre une mission sous son fil d’origine, avec l’accord qu’elle attend', () => {
    const texte = presenterApplication(
      situation({
        fils: [fil('a', 'p1'), fil('fm', 'p1')],
        missions: [mission('fm', 'a')],
        accords: [{ filId: 'fm', resume: 'toucher à la base' } as DemandeAccord]
      })
    )
    expect(texte).not.toContain('Titre fm')
    expect(texte).toMatch(/Mission en cours : « Relire le module » par Jim.*toucher à la base/)
  })

  it('garde un fil de mission finie, ou dont le fil d’origine a disparu', () => {
    const fils = [fil('a', 'p1'), fil('fm', 'p1')]
    const finie: Mission = { ...mission('fm', 'a'), etat: 'livree' }
    expect(presenterApplication(situation({ fils, missions: [finie] }))).toContain('Titre fm')
    const orpheline = mission('fm', 'supprime')
    expect(presenterApplication(situation({ fils, missions: [orpheline] }))).toContain('Titre fm')
  })

  it('montre deux projets du même nom', () => {
    const projets = [projet('p1', 'Tracendo'), projet('p2', 'Tracendo')]
    const texte = presenterApplication(
      situation({ projets, fils: [fil('a', 'p1'), fil('b', 'p2')] }),
      'Tracendo'
    )
    expect(texte).toContain('Titre a')
    expect(texte).toContain('Titre b')
  })

  it('garde un vieux fil dont le questionnaire attend, même quand la réponse doit raccourcir', () => {
    const projets = Array.from({ length: 40 }, (_, i) => projet(`p${i}`, `Projet ${i}`))
    const fils = projets.flatMap((p) =>
      Array.from({ length: 8 }, (_, i) => fil(`${p.id}-${i}`, p.id, 20 - i))
    )
    const texte = presenterApplication(
      situation({
        projets,
        fils,
        messages: (id) => [message(id, 'mot '.repeat(200))],
        questionnaireSansReponse: ({ id }) => id === 'p39-7'
      })
    )
    expect(texte.length).toBeLessThanOrEqual(REPONSE_MAX)
    expect(texte).toContain('Titre p39-7')
    expect(texte).toContain('non montré')
  })

  it('borne les fils par projet, dit combien manquent, mais garde un fil ancien qui travaille', () => {
    const fils = Array.from({ length: FILS_PAR_PROJET + 3 }, (_, i) => fil(`f${i}`, 'p1', 20 - i))
    const ancien = `f${FILS_PAR_PROJET + 2}`
    const donnees = situation({ fils, enTour: (id) => id === ancien })
    const texte = presenterApplication(donnees)
    expect(texte).toContain(`Titre ${ancien}`)
    expect(texte).toContain('(2 fil(s) plus ancien(s) non montré(s))')
    expect(presenterApplication(donnees, 'tracendo')).not.toContain('non montré')
  })

  it('refuse un projet inconnu en citant ceux qui existent', () => {
    expect(() => presenterApplication(situation(), 'Autre')).toThrow(/Tracendo, AnaCheck/)
  })
})

describe('messages d’un fil', () => {
  it('rend les derniers, dans l’ordre', () => {
    const texte = presenterMessages(
      situation({
        fils: [fil('a', 'p1')],
        messages: (id) => ['un', 'deux', 'trois'].map((mot) => message(id, mot))
      }),
      'a',
      2
    )
    expect(texte).toContain('2 message(s) sur 3')
    expect(texte).not.toContain('\nun')
    expect(texte.indexOf('deux')).toBeLessThan(texte.indexOf('trois'))
  })

  it('laisse tomber les plus anciens, et le dit, quand la réponse serait trop longue', () => {
    const texte = presenterMessages(
      situation({
        fils: [fil('a', 'p1')],
        messages: (id) =>
          Array.from({ length: 40 }, (_, i) => message(id, `N${i}. ${'x'.repeat(5000)}`))
      }),
      'a',
      40
    )
    expect(texte.length).toBeLessThan(REPONSE_MAX + 1000)
    expect(texte).toContain('N39.')
    expect(texte).not.toContain('N0.')
    expect(texte).toContain('ne tiennent pas')
  })

  it('refuse un fil inconnu', () => {
    expect(() => presenterMessages(situation(), 'x', 5)).toThrow(/Aucun fil/)
  })

  it('abrège en gardant le début et la fin', () => {
    const abrege = abreger(`DEBUT${'x'.repeat(500)}FIN ?`, 60)
    expect(abrege.startsWith('DEBUT')).toBe(true)
    expect(abrege.endsWith('FIN ?')).toBe(true)
    expect(abrege.length).toBeLessThan(70)
  })
})
