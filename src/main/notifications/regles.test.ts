import { describe, expect, it } from 'vitest'
import type { Auteur, Evenement, EtatMission, Mission, TypeFil } from '@shared/contrat'
import {
  TEXTE_ACCORD_ATTENDU,
  doitNotifier,
  texteNotification,
  type ContexteNotification
} from './regles'

const CHEF: Auteur = { type: 'agent', agentId: 'chef' }
const LEA: Auteur = { type: 'agent', agentId: 'lea' }

function contexte(
  surcharge: {
    typeFil?: TypeFil
    auteur?: Auteur
    questionnaire?: boolean
    missionsActives?: number
    autresTours?: number
    suiteEnAttente?: boolean
    nomChef?: string
  } = {}
): ContexteNotification {
  const noms: Record<string, string> = { lea: 'Léa', chef: surcharge.nomChef ?? 'Claude' }
  return {
    nomAgent: (id) => noms[id],
    estChef: (id) => id === 'chef',
    auteurDuMessage: () => surcharge.auteur ?? CHEF,
    porteUnQuestionnaire: () => surcharge.questionnaire ?? false,
    typeDuFil: () => surcharge.typeFil ?? 'direct',
    missionsActives: () => surcharge.missionsActives ?? 0,
    autresToursEnCours: () => surcharge.autresTours ?? 0,
    suiteEnAttente: () => surcharge.suiteEnAttente ?? false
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

const finDeTour = (etat: 'termine' | 'interrompu' | 'erreur' = 'termine'): Evenement => ({
  type: 'message_termine',
  filId: 'f1',
  messageId: 'x',
  etat,
  texte: 'Texte confidentiel de la réponse ?',
  coutUsd: 0.1
})

describe('texteNotification : ce qui est notifié', () => {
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

  it('annonce que le chef a besoin de Damien quand son tour finit sur un questionnaire', () => {
    expect(texteNotification(finDeTour(), contexte({ questionnaire: true }))).toBe(
      'Claude a besoin de toi'
    )
  })

  it('annonce le questionnaire même si des missions tournent encore', () => {
    expect(
      texteNotification(finDeTour(), contexte({ questionnaire: true, missionsActives: 2 }))
    ).toBe('Claude a besoin de toi')
  })

  it('annonce que le chef a terminé quand plus rien ne travaille', () => {
    expect(texteNotification(finDeTour(), contexte())).toBe('Claude a terminé')
  })

  it('prend le prénom réel du chef', () => {
    expect(texteNotification(finDeTour(), contexte({ nomChef: 'Michael' }))).toBe(
      'Michael a terminé'
    )
    expect(
      texteNotification(finDeTour(), contexte({ nomChef: 'Michael', questionnaire: true }))
    ).toBe('Michael a besoin de toi')
  })

  it('sans prénom connu pour le chef, garde un texte neutre', () => {
    const sansNom: ContexteNotification = { ...contexte(), nomAgent: () => undefined }
    expect(texteNotification(finDeTour(), sansNom)).toBe("Le chef d'équipe a terminé")
  })
})

describe('texteNotification : ce qui se tait', () => {
  it('tour du chef fini alors qu’une mission tourne encore : rien', () => {
    expect(texteNotification(finDeTour(), contexte({ missionsActives: 1 }))).toBeNull()
  })

  it('tour du chef fini alors qu’un autre agent travaille ailleurs : rien', () => {
    expect(texteNotification(finDeTour(), contexte({ autresTours: 1 }))).toBeNull()
  })

  it('tour du chef fini alors que son fil va repartir (retour de mission, message en file) : rien', () => {
    expect(texteNotification(finDeTour(), contexte({ suiteEnAttente: true }))).toBeNull()
  })

  it('mission livrée, en échec, démarrée ou arrêtée : rien', () => {
    for (const etat of ['livree', 'echouee', 'en_cours', 'interrompue'] as const) {
      expect(
        texteNotification({ type: 'mission_modifiee', mission: mission(etat) }, contexte())
      ).toBeNull()
    }
  })

  it('tour terminé d’un agent autre que le chef : rien, même avec plus rien en cours', () => {
    expect(texteNotification(finDeTour(), contexte({ auteur: LEA }))).toBeNull()
  })

  it('tour du chef interrompu ou en erreur : rien, même avec un questionnaire', () => {
    for (const etat of ['interrompu', 'erreur'] as const) {
      expect(texteNotification(finDeTour(etat), contexte())).toBeNull()
      expect(texteNotification(finDeTour(etat), contexte({ questionnaire: true }))).toBeNull()
    }
  })

  it('tour du chef dans un salon : rien', () => {
    expect(texteNotification(finDeTour(), contexte({ typeFil: 'salon' }))).toBeNull()
  })

  it("message qui n'est pas celui d'un agent : rien", () => {
    expect(texteNotification(finDeTour(), contexte({ auteur: { type: 'application' } }))).toBeNull()
  })

  it('autres événements : rien', () => {
    expect(texteNotification({ type: 'consommation_modifiee' }, contexte())).toBeNull()
    expect(texteNotification({ type: 'accord_resolu', demandeId: 'd1' }, contexte())).toBeNull()
  })

  it('ne cite jamais le contenu de la conversation', () => {
    const textes = [
      texteNotification(finDeTour(), contexte()),
      texteNotification(finDeTour(), contexte({ questionnaire: true }))
    ]
    for (const texte of textes) expect(texte).not.toMatch(/confidenti|p1|f1/i)
  })
})

describe('doitNotifier', () => {
  it('notifie seulement quand l’interrupteur est allumé et que la fenêtre n’a pas le focus', () => {
    expect(doitNotifier({ notificationsActives: true, fenetreAuFocus: false })).toBe(true)
    expect(doitNotifier({ notificationsActives: true, fenetreAuFocus: true })).toBe(false)
    expect(doitNotifier({ notificationsActives: false, fenetreAuFocus: false })).toBe(false)
  })
})
