import { describe, expect, it } from 'vitest'
import type { Auteur, Message, PieceJointe } from '@shared/contrat'
import type { PieceLisible } from '../fils/regles-pieces'
import {
  PLAFOND_ECHANGES_DIRECTS,
  apresDecision,
  apresPriseDeParole,
  messagesNonVus,
  ouvrirDeroule,
  prochaineEtape,
  retrouverInvite,
  transcrire,
  trouverMentions,
  type Deroule,
  type Etape,
  type Intervenant,
  type PriseDeParole
} from './tour-de-parole'

const HUGO: Intervenant = { id: 'hugo', nom: 'Hugo' }
const INES: Intervenant = { id: 'ines', nom: 'Inès' }
const SARAH: Intervenant = { id: 'sarah', nom: 'Sarah' }
const TOM: Intervenant = { id: 'tom', nom: 'Tom' }
const INVITES = [HUGO, INES, SARAH, TOM]

describe('mentions', () => {
  it('reconnaît un prénom sans tenir compte de la casse ni des accents', () => {
    expect(trouverMentions('@hugo et @INES, vous en êtes où ?', INVITES, null)).toEqual([
      'hugo',
      'ines'
    ])
    expect(trouverMentions('@Inès ?', INVITES, null)).toEqual(['ines'])
  })

  it('accepte une ponctuation ou une fin de texte après le prénom', () => {
    for (const texte of ['@Hugo.', '@Hugo,', '@Hugo :', '@Hugo?', '(@Hugo)', "@Hugo'", '@Hugo']) {
      expect(trouverMentions(texte, INVITES, null), texte).toEqual(['hugo'])
    }
  })

  it('ne prend pas un prénom qui ne fait que commencer un mot plus long', () => {
    expect(trouverMentions('@Tomas, @Hugolin, @Hugo_2', INVITES, null)).toEqual([])
  })

  it('ignore un prénom inconnu et une adresse mail', () => {
    expect(
      trouverMentions('@Kevin, écris à hugo@clinique.fr ou contact@tom.fr', INVITES, null)
    ).toEqual([])
  })

  it("ne compte ni l'auteur lui-même ni le chef, absent des invités", () => {
    expect(trouverMentions('@Hugo je reprends, et @Claude valide', INVITES, 'hugo')).toEqual([])
  })

  it("rend chaque invité une seule fois, dans l'ordre de sa première mention", () => {
    expect(trouverMentions('@Sarah puis @Hugo, puis encore @sarah', INVITES, null)).toEqual([
      'sarah',
      'hugo'
    ])
  })

  it('préfère le prénom le plus long quand deux prénoms commencent pareil', () => {
    const marie = { id: 'marie', nom: 'Marie' }
    const marieAnne = { id: 'marie-anne', nom: 'Marie-Anne' }
    expect(trouverMentions('@Marie-Anne puis @Marie', [marie, marieAnne], null)).toEqual([
      'marie-anne',
      'marie'
    ])
  })

  it('retrouve un invité désigné par le modérateur, avec ou sans @', () => {
    expect(retrouverInvite('@ines', INVITES)).toBe('ines')
    expect(retrouverInvite(' Hugo ', INVITES)).toBe('hugo')
    expect(retrouverInvite('Kevin', INVITES)).toBeNull()
  })
})

/** Sert l'étape attendue d'une parole et rend le déroulé qui suit la réponse donnée. */
function parler(deroule: Deroule, agentId: string, reponse: string): Deroule {
  const etape = prochaineEtape(deroule)
  expect(etape).toMatchObject({ type: 'parole', agentId })
  return apresPriseDeParole(deroule, etape as PriseDeParole, reponse, INVITES)
}

describe('enchaînement des prises de parole', () => {
  it("sans mention de l'utilisateur, le modérateur décide d'abord", () => {
    const deroule = ouvrirDeroule(8, 'Où en est la maquette ?', INVITES)
    expect(prochaineEtape(deroule)).toEqual({ type: 'moderateur' })
  })

  it("les invités nommés par l'utilisateur parlent d'abord, dans l'ordre", () => {
    let deroule = ouvrirDeroule(8, '@Inès et @Hugo : la maquette est prête ?', INVITES)
    expect(prochaineEtape(deroule)).toEqual({
      type: 'parole',
      agentId: 'ines',
      sollicitation: { type: 'utilisateur' }
    })
    deroule = parler(deroule, 'ines', 'Oui, dans docs/maquettes.')
    deroule = parler(deroule, 'hugo', 'Je la branche demain.')
    expect(prochaineEtape(deroule)).toEqual({ type: 'moderateur' })
  })

  it('un invité interpellé par un collègue répond directement, sans le modérateur', () => {
    let deroule = apresDecision(ouvrirDeroule(8, 'Où en est-on ?', INVITES), 'hugo')
    deroule = parler(deroule, 'hugo', '@Inès, la maquette est-elle terminée ?')
    expect(prochaineEtape(deroule)).toEqual({
      type: 'parole',
      agentId: 'ines',
      sollicitation: { type: 'collegue', deId: 'hugo' }
    })
  })

  it('après deux échanges directs, le modérateur reprend la main', () => {
    let deroule = apresDecision(ouvrirDeroule(8, 'Où en est-on ?', INVITES), 'hugo')
    deroule = parler(deroule, 'hugo', '@Inès, la maquette est prête ?')
    deroule = parler(deroule, 'ines', 'Presque. @Hugo, tu as besoin des icônes ?')
    deroule = parler(deroule, 'hugo', 'Oui. @Inès, pour quand ?')
    expect(PLAFOND_ECHANGES_DIRECTS).toBe(2)
    expect(prochaineEtape(deroule)).toEqual({ type: 'moderateur' })
  })

  it('le plafond vaut aussi quand un invité interpelle plusieurs collègues à la fois', () => {
    let deroule = apresDecision(ouvrirDeroule(8, 'Où en est-on ?', INVITES), 'hugo')
    deroule = parler(deroule, 'hugo', '@Inès la maquette ? @Sarah le schéma ? @Tom les tests ?')
    deroule = parler(deroule, 'ines', 'Prête.')
    deroule = parler(deroule, 'sarah', 'Prêt aussi. @Hugo, tu veux le script ?')
    expect(prochaineEtape(deroule)).toEqual({ type: 'moderateur' })
  })

  it('une décision du modérateur remet le compte des échanges directs à zéro', () => {
    let deroule = apresDecision(ouvrirDeroule(8, 'Où en est-on ?', INVITES), 'hugo')
    deroule = parler(deroule, 'hugo', '@Inès ?')
    deroule = parler(deroule, 'ines', '@Hugo ?')
    deroule = apresDecision(parler(deroule, 'hugo', 'Réponse.'), 'sarah')
    expect(deroule.echangesDirects).toBe(0)
    deroule = parler(deroule, 'sarah', '@Tom ?')
    expect(prochaineEtape(deroule)).toMatchObject({ type: 'parole', agentId: 'tom' })
  })

  it("la réponse à un collègue passe avant les invités encore attendus par l'utilisateur", () => {
    let deroule = ouvrirDeroule(8, '@Hugo puis @Sarah, votre avis ?', INVITES)
    deroule = parler(deroule, 'hugo', '@Inès, la maquette est prête ?')
    deroule = parler(deroule, 'ines', 'Oui.')
    expect(prochaineEtape(deroule)).toEqual({
      type: 'parole',
      agentId: 'sarah',
      sollicitation: { type: 'utilisateur' }
    })
  })

  it("n'ajoute pas une seconde fois un invité déjà attendu", () => {
    let deroule = ouvrirDeroule(8, '@Hugo puis @Sarah ?', INVITES)
    deroule = parler(deroule, 'hugo', '@Sarah, ton avis ?')
    expect(deroule.enAttente).toEqual([
      { agentId: 'sarah', sollicitation: { type: 'utilisateur' } }
    ])
  })

  it("chaque prise de parole d'un invité consomme le budget, pas les décisions", () => {
    let deroule = ouvrirDeroule(3, 'Question ?', INVITES)
    deroule = apresDecision(deroule, 'hugo')
    expect(deroule.budgetRestant).toBe(3)
    deroule = parler(deroule, 'hugo', 'Réponse.')
    expect(deroule.budgetRestant).toBe(2)
  })

  it('budget épuisé : le modérateur doit conclure, même si des invités sont attendus', () => {
    let deroule = ouvrirDeroule(2, '@Hugo @Inès @Sarah ?', INVITES)
    deroule = parler(deroule, 'hugo', 'Un.')
    deroule = parler(deroule, 'ines', 'Deux.')
    expect(prochaineEtape(deroule)).toEqual<Etape>({ type: 'conclusion_forcee' })
  })

  it("le budget repart à neuf à chaque message de l'utilisateur", () => {
    const epuise = parler(ouvrirDeroule(1, '@Hugo ?', INVITES), 'hugo', 'Oui.')
    expect(prochaineEtape(epuise)).toEqual({ type: 'conclusion_forcee' })
    const suivant = ouvrirDeroule(1, 'Et maintenant ?', INVITES)
    expect(suivant.budgetRestant).toBe(1)
    expect(prochaineEtape(suivant)).toEqual({ type: 'moderateur' })
  })
})

function message(
  id: string,
  auteur: Auteur,
  texte: string,
  etat: Message['etat'] = 'termine'
): Message {
  return { id, filId: 'f', auteur, texte, pieces: [], actions: [], etat, date: '', coutUsd: null }
}

const UTILISATEUR: Auteur = { type: 'utilisateur' }
const agent = (agentId: string): Auteur => ({ type: 'agent', agentId })
const NOMS = {
  utilisateur: 'Damien',
  agents: new Map([
    ['claude', 'Claude'],
    ['hugo', 'Hugo'],
    ['ines', 'Inès']
  ])
}

const sansPiece = (): PieceLisible[] => []
const CAPTURE: PieceJointe = { id: 'p1', nom: 'capture.png', typeMime: 'image/png', taille: 10 }

describe('ce qu’un intervenant n’a pas encore lu', () => {
  const FIL = [
    message('1', UTILISATEUR, 'La maquette est prête ?'),
    message('2', agent('claude'), '@Inès — Est-elle terminée ?'),
    message('3', agent('ines'), 'Oui. @Hugo, tu la branches ?'),
    message('4', { type: 'application' }, 'La limite est atteinte.'),
    message('5', agent('hugo'), 'Demain.')
  ]

  it('rend tout le fil, sans ses propres messages, à qui n’a encore rien vu', () => {
    expect(messagesNonVus(FIL, 'ines', null).map((m) => m.id)).toEqual(['1', '2', '4', '5'])
  })

  it('rend seulement ce qui suit le dernier message vu', () => {
    expect(messagesNonVus(FIL, 'hugo', '3').map((m) => m.id)).toEqual(['4'])
    expect(messagesNonVus(FIL, 'claude', '2').map((m) => m.id)).toEqual(['3', '4', '5'])
  })

  it('fait tout relire quand le dernier message vu est introuvable', () => {
    expect(messagesNonVus(FIL, 'hugo', 'disparu').map((m) => m.id)).toEqual(['1', '2', '3', '4'])
  })

  it('écarte un message en cours de rédaction ou vide', () => {
    const fil = [
      message('1', agent('hugo'), 'Je regarde', 'en_cours'),
      message('2', agent('ines'), '  ')
    ]
    expect(messagesNonVus(fil, 'claude', null)).toEqual([])
  })

  it('précède chaque message de son auteur, et signale un message interrompu ou en erreur', () => {
    const texte = transcrire(
      [
        message('1', UTILISATEUR, 'Question ?'),
        message('2', agent('ines'), ' Réponse. '),
        message('3', agent('hugo'), 'Coupé', 'interrompu'),
        message('4', agent('parti'), 'Ancien collègue', 'erreur'),
        message('5', { type: 'application' }, 'Limite atteinte.')
      ],
      NOMS,
      sansPiece
    )
    expect(texte).toBe(
      [
        'Damien :\nQuestion ?',
        '@Inès :\nRéponse.',
        '@Hugo (interrompu) :\nCoupé',
        '@parti (en erreur) :\nAncien collègue',
        'Application :\nLimite atteinte.'
      ].join('\n\n')
    )
  })

  it('garde un message sans texte qui porte une pièce jointe', () => {
    const fil = [{ ...message('1', UTILISATEUR, ''), pieces: [CAPTURE] }]
    expect(messagesNonVus(fil, 'claude', null).map((m) => m.id)).toEqual(['1'])
  })

  it('donne à l’agent le chemin de chaque pièce jointe, après le texte', () => {
    const texte = transcrire(
      [{ ...message('1', UTILISATEUR, 'Regarde ça.'), pieces: [CAPTURE] }],
      NOMS,
      (filId, pieces) =>
        pieces.map((p) => ({ nom: p.nom, typeMime: p.typeMime, chemin: `D:/${filId}/${p.id}` }))
    )
    expect(texte.startsWith('Damien :\nRegarde ça.\n\nPièces jointes')).toBe(true)
    expect(texte).toContain('- « capture.png » (image/png) : D:/f/p1')
  })
})
