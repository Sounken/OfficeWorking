import { describe, expect, it } from 'vitest'
import type { Auteur, Evenement, EtatMission, Mission, TypeFil } from '@shared/contrat'
import {
  TEXTE_ACCORD_ATTENDU,
  doitNotifier,
  texteNotification,
  type ContexteNotification
} from './regles'

function contexte(
  surcharge: {
    typeFil?: TypeFil
    auteur?: Auteur
    missionEnCours?: boolean
  } = {}
): ContexteNotification {
  return {
    nomAgent: (id) => (id === 'lea' ? 'Léa' : undefined),
    auteurDuMessage: () => surcharge.auteur ?? { type: 'agent', agentId: 'lea' },
    typeDuFil: () => surcharge.typeFil ?? 'direct',
    missionEnCoursDansLeFil: () => surcharge.missionEnCours ?? false
  }
}

function mission(etat: EtatMission): Mission {
  return {
    id: 'm1',
    titre: 'Un titre confidentiel',
    consigne: 'Une consigne confidentielle',
    agentId: 'lea',
    projetId: 'p1',
    filOrigineId: 'f0',
    filId: 'f1',
    toucheInterface: false,
    etat,
    debut: '2026-12-08T10:00:00.000Z',
    fin: null,
    compteRendu: 'Un compte rendu confidentiel',
    coutUsd: 0
  }
}

const finDeTour = (etat: 'termine' | 'interrompu' | 'erreur'): Evenement => ({
  type: 'message_termine',
  filId: 'f1',
  messageId: 'x',
  etat,
  texte: 'Texte confidentiel de la réponse',
  coutUsd: 0.1
})

describe('texteNotification', () => {
  it('annonce un accord attendu, sans dire lequel ni pour quel agent ou projet', () => {
    const evenement: Evenement = {
      type: 'accord_demande',
      demande: {
        id: 'd1',
        agentId: 'lea',
        projetId: 'p1',
        filId: 'f1',
        missionId: null,
        motif: 'suppression',
        resume: 'Supprime dossier-secret',
        detail: 'rm -rf dossier-secret',
        date: '2026-12-08T10:00:00.000Z'
      }
    }
    expect(texteNotification(evenement, contexte())).toBe(TEXTE_ACCORD_ATTENDU)
  })

  it('annonce une mission livrée avec le prénom de l’agent', () => {
    expect(
      texteNotification({ type: 'mission_modifiee', mission: mission('livree') }, contexte())
    ).toBe('Mission terminée — Léa')
  })

  it('annonce une mission en échec', () => {
    expect(
      texteNotification({ type: 'mission_modifiee', mission: mission('echouee') }, contexte())
    ).toBe('Mission en échec — Léa')
  })

  it("se tait sur une mission qui démarre ou que l'utilisateur a arrêtée", () => {
    for (const etat of ['en_cours', 'interrompue'] as const) {
      expect(
        texteNotification({ type: 'mission_modifiee', mission: mission(etat) }, contexte())
      ).toBeNull()
    }
  })

  it('annonce la fin du tour d’un agent dans un fil direct', () => {
    expect(texteNotification(finDeTour('termine'), contexte())).toBe('Tour terminé — Léa')
  })

  it('se tait sur un tour interrompu ou en erreur', () => {
    expect(texteNotification(finDeTour('interrompu'), contexte())).toBeNull()
    expect(texteNotification(finDeTour('erreur'), contexte())).toBeNull()
  })

  it('se tait dans un salon', () => {
    expect(texteNotification(finDeTour('termine'), contexte({ typeFil: 'salon' }))).toBeNull()
  })

  it('laisse la mission prévenir seule : pas de notification pour son tour', () => {
    expect(texteNotification(finDeTour('termine'), contexte({ missionEnCours: true }))).toBeNull()
  })

  it("se tait quand le message n'est pas celui d'un agent", () => {
    expect(
      texteNotification(finDeTour('termine'), contexte({ auteur: { type: 'application' } }))
    ).toBeNull()
  })

  it('ne cite jamais le contenu de la conversation ni des missions', () => {
    const textes = [
      texteNotification(finDeTour('termine'), contexte()),
      texteNotification({ type: 'mission_modifiee', mission: mission('livree') }, contexte())
    ]
    for (const texte of textes) expect(texte).not.toMatch(/confidenti/i)
  })

  it('ne dit rien des autres événements', () => {
    expect(texteNotification({ type: 'consommation_modifiee' }, contexte())).toBeNull()
    expect(texteNotification({ type: 'accord_resolu', demandeId: 'd1' }, contexte())).toBeNull()
  })

  it("sans nom connu pour l'agent, garde le texte neutre", () => {
    const sansNom: ContexteNotification = { ...contexte(), nomAgent: () => undefined }
    expect(texteNotification(finDeTour('termine'), sansNom)).toBe('Tour terminé')
  })
})

describe('doitNotifier', () => {
  it('notifie quand l’interrupteur est allumé et que la fenêtre n’a pas le focus', () => {
    expect(doitNotifier({ notificationsActives: true, fenetreAuFocus: false })).toBe(true)
  })
  it('ne notifie pas quand la fenêtre a le focus', () => {
    expect(doitNotifier({ notificationsActives: true, fenetreAuFocus: true })).toBe(false)
  })
  it('ne notifie pas quand l’interrupteur est éteint', () => {
    expect(doitNotifier({ notificationsActives: false, fenetreAuFocus: false })).toBe(false)
  })
})
