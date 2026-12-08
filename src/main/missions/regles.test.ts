import { describe, expect, it } from 'vitest'
import type { Mission } from '@shared/contrat'
import { annonceDeRetour, etatFinalDeMission, missionsApresRedemarrage } from './regles'

function mission(changement: Partial<Mission> = {}): Mission {
  return {
    id: 'm1',
    titre: 'Bouton Enregistrer',
    consigne: 'Corrige le bouton.',
    agentId: 'hugo',
    projetId: 'p1',
    filOrigineId: 'f0',
    filId: 'f1',
    toucheInterface: true,
    etat: 'en_cours',
    debut: '2026-12-04T09:00:00.000Z',
    fin: null,
    compteRendu: null,
    coutUsd: 0,
    ...changement
  }
}

describe('état final d’une mission', () => {
  it('suit la fin du tour qui la menait', () => {
    expect(etatFinalDeMission('termine')).toBe('livree')
    expect(etatFinalDeMission('erreur')).toBe('echouee')
    expect(etatFinalDeMission('interrompu')).toBe('interrompue')
  })
})

describe('annonce du retour d’une mission', () => {
  it('donne le compte rendu d’une mission livrée', () => {
    const texte = annonceDeRetour(
      mission({ etat: 'livree', compteRendu: 'Fait : le bouton enregistre.' }),
      'Hugo'
    )
    expect(texte).toBe(
      'Mission « Bouton Enregistrer » livrée par Hugo.\n\nFait : le bouton enregistre.'
    )
  })

  it('dit qu’une mission livrée n’a pas de compte rendu', () => {
    expect(annonceDeRetour(mission({ etat: 'livree' }), 'Hugo')).toBe(
      'Mission « Bouton Enregistrer » livrée par Hugo, sans compte rendu.'
    )
  })

  it('dit clairement l’échec, avec sa raison', () => {
    const texte = annonceDeRetour(
      mission({ etat: 'echouee', compteRendu: 'Le service Claude est surchargé.' }),
      'Hugo'
    )
    expect(texte).toContain('en échec')
    expect(texte).toContain('Le service Claude est surchargé.')
  })

  it('dit l’interruption sans reprendre le travail partiel', () => {
    const texte = annonceDeRetour(
      mission({ etat: 'interrompue', compteRendu: 'Je commence par lire…' }),
      'Hugo'
    )
    expect(texte).toContain('interrompue')
    expect(texte).not.toContain('Je commence')
  })

  it('joint les fichiers touchés après le compte rendu', () => {
    const fichiersTouches = 'Fichiers touchés (projet, modifications non commitées) :\n a.ts | 2 +-'
    const texte = annonceDeRetour(
      mission({ etat: 'livree', compteRendu: 'Fait : ok.', fichiersTouches }),
      'Hugo'
    )
    expect(texte).toBe(
      `Mission « Bouton Enregistrer » livrée par Hugo.\n\nFait : ok.\n\n${fichiersTouches}`
    )
  })

  it('refuse d’annoncer une mission encore en cours', () => {
    expect(() => annonceDeRetour(mission(), 'Hugo')).toThrow()
  })
})

describe('missions au redémarrage de l’application', () => {
  const maintenant = '2026-12-04T10:00:00.000Z'

  it('passe « interrompue » une mission restée en cours, et elle seule', () => {
    const livree = mission({ id: 'm2', etat: 'livree', fin: '2026-12-04T09:30:00.000Z' })
    const [orpheline, intacte] = missionsApresRedemarrage([mission(), livree], maintenant)
    expect(orpheline).toMatchObject({ etat: 'interrompue', fin: maintenant })
    expect(orpheline.compteRendu).toBe("L'application a été fermée pendant la mission.")
    expect(intacte).toBe(livree)
  })

  it('rend la même liste quand aucune mission n’est en cours', () => {
    const missions = [mission({ etat: 'livree' })]
    expect(missionsApresRedemarrage(missions, maintenant)).toBe(missions)
  })
})
