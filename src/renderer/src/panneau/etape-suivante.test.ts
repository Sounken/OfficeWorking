import { describe, expect, it } from 'vitest'
import type { EtatDepot, LecturePr, PrDuDepot } from '@shared/contrat'
import { etapeSuivante } from './etape-suivante'

/** Une branche poussée, en avance, sur un site dont le jeton est connu. */
const pret: EtatDepot = {
  empechement: null,
  branche: 'dev/a',
  principale: 'main',
  surPrincipale: false,
  commit: 'abc',
  titreDuCommit: 'Essai',
  fichiers: [],
  distant: true,
  poussee: true,
  commitsAPousser: 0,
  commitsARecuperer: 0,
  commitsEnAvance: 2,
  hebergement: { hebergeur: 'gitea', site: 'http://git.exemple:3000', depot: 'a/b', jeton: true }
}
const fichier = {
  chemin: 'a.ts',
  ancienChemin: null,
  statut: 'modifie',
  nonSuivi: false
} as const
const sansPr: LecturePr = { lue: true, pr: null }
const pr: PrDuDepot = {
  numero: 3,
  titre: 'Essai',
  adresse: 'http://git.exemple:3000/a/b/pulls/3',
  vers: 'main',
  commit: 'abc',
  etat: 'ouverte',
  fusionnable: 'oui',
  raison: null
}
const type = (etat: Partial<EtatDepot>, lecture: LecturePr | null = sansPr): string =>
  etapeSuivante({ ...pret, ...etat }, lecture).type

describe('étape suivante', () => {
  it('va de pousser à ouvrir la PR, puis à la fusionner', () => {
    expect(type({ poussee: false, commitsAPousser: 2 })).toBe('pousser')
    expect(type({ commitsAPousser: 1 }, { lue: true, pr })).toBe('pousser')
    expect(type({}, null)).toBe('lecture_pr')
    expect(type({})).toBe('ouvrir_pr')
    expect(type({}, { lue: true, pr })).toBe('fusionner')
    expect(type({}, { lue: true, pr: { ...pr, etat: 'fusionnee' } })).toBe('fusionnee')
  })

  it('sur la branche principale, propose une branche et jamais de pousser', () => {
    const surPrincipale = { surPrincipale: true, branche: 'main' }
    expect(type({ ...surPrincipale, fichiers: [fichier] })).toBe('creer_branche')
    expect(type({ ...surPrincipale, commitsAPousser: 1 })).toBe('creer_branche')
    expect(type(surPrincipale)).toBe('rien')
  })

  it('n’a rien à proposer pour une branche sans commit à elle', () => {
    expect(type({ poussee: false, commitsEnAvance: 0 })).toBe('rien')
    expect(type({ commitsEnAvance: 0 })).toBe('rien')
  })

  it('dit ce qui empêche d’avancer', () => {
    expect(type({ empechement: 'Copie détachée.' })).toBe('information')
    expect(type({ distant: false, poussee: false })).toBe('information')
    expect(type({ commitsARecuperer: 1, commitsAPousser: 1 })).toBe('information')
    expect(type({ hebergement: null })).toBe('information')
    expect(type({}, { lue: false, message: 'Pas de réponse.' })).toBe('pr_non_lue')
  })

  it('sans jeton, renvoie aux Réglages en nommant le site', () => {
    const hebergement = pret.hebergement && { ...pret.hebergement, jeton: false }
    expect(etapeSuivante({ ...pret, hebergement }, null)).toEqual({
      type: 'information',
      message: 'Pour ouvrir ou fusionner une PR, il faut un jeton pour git.exemple:3000.',
      reglages: true
    })
  })
})
