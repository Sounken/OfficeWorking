import { describe, expect, it } from 'vitest'
import type { Action, Evenement, Fil, Message } from '@shared/contrat'
import { ETAT_INITIAL, reduireMoteur, type EtatMoteur } from './etat'

function message(id: string, extra: Partial<Message> = {}): Message {
  return {
    id,
    filId: 'f1',
    auteur: { type: 'agent', agentId: 'lea' },
    texte: '',
    pieces: [],
    actions: [],
    etat: 'en_cours',
    date: '2026-12-04T10:00:00.000Z',
    coutUsd: null,
    ...extra
  }
}

function fil(id: string, projetId = 'p1'): Fil {
  return {
    id,
    type: 'direct',
    projetId,
    titre: id,
    participants: ['lea'],
    budgetTours: 0,
    creeLe: '2026-12-04T09:00:00.000Z',
    modifieLe: '2026-12-04T09:00:00.000Z'
  }
}

function recevoir(etat: EtatMoteur, ...evenements: Evenement[]): EtatMoteur {
  return evenements.reduce(
    (courant, evenement) => reduireMoteur(courant, { type: 'evenement', evenement }),
    etat
  )
}

const charge = reduireMoteur(ETAT_INITIAL, {
  type: 'messages_charges',
  filId: 'f1',
  messages: [message('m1', { auteur: { type: 'utilisateur' }, etat: 'termine' })]
})

describe("réponse d'un agent reçue par événements", () => {
  it('assemble le texte par ajouts successifs, puis le texte final le remplace', () => {
    const etat = recevoir(
      charge,
      { type: 'message_ajoute', message: message('m2') },
      { type: 'message_texte', filId: 'f1', messageId: 'm2', ajout: 'Bon' },
      { type: 'message_texte', filId: 'f1', messageId: 'm2', ajout: 'jour' }
    )
    expect(etat.messages.f1[1].texte).toBe('Bonjour')

    const fini = recevoir(etat, {
      type: 'message_termine',
      filId: 'f1',
      messageId: 'm2',
      etat: 'termine',
      texte: 'Bonjour.',
      coutUsd: 0.12
    })
    expect(fini.messages.f1[1]).toMatchObject({ texte: 'Bonjour.', etat: 'termine', coutUsd: 0.12 })
  })

  it("met à jour une action par son identifiant au lieu de l'ajouter deux fois", () => {
    const action: Action = { id: 'a1', outil: 'Bash', resume: 'Exécute npm test', etat: 'en_cours' }
    const etat = recevoir(
      charge,
      { type: 'message_ajoute', message: message('m2') },
      { type: 'message_action', filId: 'f1', messageId: 'm2', action },
      { type: 'message_action', filId: 'f1', messageId: 'm2', action: { ...action, etat: 'faite' } }
    )
    expect(etat.messages.f1[1].actions).toEqual([{ ...action, etat: 'faite' }])
  })

  it('ne duplique pas un message reçu deux fois', () => {
    const etat = recevoir(
      charge,
      { type: 'message_ajoute', message: message('m2') },
      { type: 'message_ajoute', message: message('m2', { texte: 'repris' }) }
    )
    expect(etat.messages.f1.map((m) => m.id)).toEqual(['m1', 'm2'])
    expect(etat.messages.f1[1].texte).toBe('repris')
  })

  it("ignore les événements d'un fil dont les messages ne sont pas chargés", () => {
    const etat = recevoir(
      ETAT_INITIAL,
      { type: 'message_ajoute', message: message('m2') },
      { type: 'message_texte', filId: 'f1', messageId: 'm2', ajout: 'x' }
    )
    expect(etat.messages).toEqual({})
  })

  it("ignore l'ajout de texte d'un message inconnu", () => {
    const etat = recevoir(charge, {
      type: 'message_texte',
      filId: 'f1',
      messageId: 'm9',
      ajout: 'x'
    })
    expect(etat).toBe(charge)
  })
})

describe('fils et projets', () => {
  it('retirer un projet retire ses fils et leurs messages, pas ceux des autres', () => {
    const depart: EtatMoteur = {
      ...charge,
      projets: [
        { id: 'p1', nom: 'A', chemin: 'C:/a', ajouteLe: '' },
        { id: 'p2', nom: 'B', chemin: 'C:/b', ajouteLe: '' }
      ],
      fils: [fil('f1', 'p1'), fil('f2', 'p2')]
    }
    const etat = reduireMoteur(depart, { type: 'projet_retire', projetId: 'p1' })
    expect(etat.projets.map((p) => p.id)).toEqual(['p2'])
    expect(etat.fils.map((f) => f.id)).toEqual(['f2'])
    expect(etat.messages.f1).toBeUndefined()
  })

  it("un fil créé puis annoncé par le moteur ne figure qu'une fois", () => {
    const etat = recevoir(reduireMoteur(charge, { type: 'fil_enregistre', fil: fil('f3') }), {
      type: 'fil_modifie',
      fil: { ...fil('f3'), titre: 'Renommé' }
    })
    expect(etat.fils.filter((f) => f.id === 'f3')).toHaveLength(1)
    expect(etat.fils[0].titre).toBe('Renommé')
  })
})

describe('alertes de boucle', () => {
  const alerte = {
    agentId: 'lea',
    filId: 'f1',
    missionId: null,
    commande: 'npm test',
    echecs: 3,
    date: '2026-12-08T10:00:00.000Z'
  }

  it("garde la dernière alerte d'un fil jusqu'à ce qu'elle soit écartée", () => {
    const etat = recevoir(
      charge,
      { type: 'boucle_detectee', alerte },
      { type: 'boucle_detectee', alerte: { ...alerte, commande: 'npm run lint' } }
    )
    expect(etat.alertesBoucle.f1.commande).toBe('npm run lint')
    const vue = reduireMoteur(etat, { type: 'alerte_boucle_vue', filId: 'f1' })
    expect(vue.alertesBoucle).toEqual({})
  })

  it('ignore une alerte sans fil, et retire celle d’un fil supprimé', () => {
    expect(recevoir(charge, { type: 'boucle_detectee', alerte: { ...alerte, filId: null } })).toBe(
      charge
    )
    const etat = recevoir(
      charge,
      { type: 'boucle_detectee', alerte },
      { type: 'fil_supprime', filId: 'f1' }
    )
    expect(etat.alertesBoucle).toEqual({})
  })
})
