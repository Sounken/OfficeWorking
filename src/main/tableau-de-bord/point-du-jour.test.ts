import { describe, expect, it } from 'vitest'
import type { EtatProposition, Fil, Message, Mission } from '@shared/contrat'
import {
  attendUneReponse,
  composerPointDuJour,
  extraireRubriques,
  filAttend,
  propositionsAValider,
  questionnairesSansReponse
} from './point-du-jour'
import type { TourConsomme } from './synthese'

describe('rubriques d’un compte rendu', () => {
  it('lit le format imposé, sur une ligne', () => {
    const texte = [
      'Fait : le bouton enregistre.',
      'Preuve : `npm test` → 12 passed',
      'Non vérifié : le rendu sous Windows 10.',
      'À décider : garder l’ancien bouton ?'
    ].join('\n')
    expect(extraireRubriques(texte)).toEqual({
      nonVerifie: 'le rendu sous Windows 10.',
      aDecider: 'garder l’ancien bouton ?'
    })
  })

  it('tolère gras, puces, titres, accents absents et contenu sur plusieurs lignes', () => {
    const texte = [
      '## Fait',
      '- deux règles',
      '- **Non verifie** :',
      '  - la capture',
      '  - le cas réel',
      '### A DECIDER',
      '1. Option A ou B',
      '**Preuve (npm test) :** vert'
    ].join('\n')
    expect(extraireRubriques(texte)).toEqual({
      nonVerifie: '- la capture\n  - le cas réel',
      aDecider: '1. Option A ou B'
    })
    expect(extraireRubriques('**À décider :** la date').aDecider).toBe('la date')
    expect(extraireRubriques('Non vérifié (faute de temps) — le build').nonVerifie).toBe('le build')
  })

  it('ignore un compte rendu hors format, une rubrique vide ou « rien », sans erreur', () => {
    expect(extraireRubriques('J’ai corrigé le bouton, tout marche.')).toEqual({
      nonVerifie: null,
      aDecider: null
    })
    expect(extraireRubriques('Non vérifié : rien.\nÀ décider : —')).toEqual({
      nonVerifie: null,
      aDecider: null
    })
    expect(extraireRubriques('Non vérifié :\nÀ décider : x').nonVerifie).toBeNull()
    expect(extraireRubriques(null)).toEqual({ nonVerifie: null, aDecider: null })
    expect(extraireRubriques(42 as unknown as string)).toEqual({ nonVerifie: null, aDecider: null })
  })

  it('ne prend pas une phrase qui commence par un nom de rubrique', () => {
    const texte = 'Non vérifié : le build\nFait le ménage dans les tests.'
    expect(extraireRubriques(texte).nonVerifie).toBe('le build\nFait le ménage dans les tests.')
  })

  it('garde la dernière occurrence et borne la longueur', () => {
    expect(extraireRubriques('À décider : a\nFait : x\nÀ décider : b').aDecider).toBe('b')
    const long = extraireRubriques(`Non vérifié : ${'x'.repeat(5000)}`).nonVerifie
    expect(long?.length).toBe(1000)
  })
})

function mission(changement: Partial<Mission>): Mission {
  return {
    id: 'm',
    titre: 'Titre',
    consigne: 'c',
    agentId: 'lea',
    projetId: 'p1',
    filOrigineId: 'f0',
    filId: 'f1',
    toucheInterface: false,
    etat: 'livree',
    debut: '2026-12-07T08:00:00',
    fin: '2026-12-07T09:00:00',
    compteRendu: null,
    coutUsd: 0,
    ...changement
  }
}

function tour(date: string, coutUsd: number): TourConsomme {
  return { date, agentId: 'lea', projetId: 'p1', filId: null, coutUsd, modeles: [] }
}

describe('tour qui laisse la main à l’utilisateur', () => {
  const agent = { type: 'agent', agentId: 'claude' } as const
  const fini = { auteur: agent, etat: 'termine', texte: 'Fait : le bouton.' } as const

  it('repère un questionnaire, une décision à prendre ou un échec', () => {
    expect(attendUneReponse({ ...fini, questionnaire: { questions: [] } })).toBe(true)
    expect(attendUneReponse({ ...fini, texte: '**À décider** : fusionner ?' })).toBe(true)
    expect(attendUneReponse({ ...fini, etat: 'erreur' })).toBe(true)
  })

  it('attend tant qu’une proposition n’est ni enregistrée ni écartée', () => {
    const proposition = { id: 'x', type: 'projet', chemin: 'C:\\Appli' } as const
    const avec = (etat: EtatProposition): boolean =>
      attendUneReponse({ ...fini, propositions: [{ ...proposition, etat }] })
    expect(avec('a_valider')).toBe(true)
    expect(avec('enregistree')).toBe(false)
    expect(avec('ecartee')).toBe(false)
  })

  it('se tait sur un compte rendu sans décision, un tour arrêté ou un autre auteur', () => {
    expect(attendUneReponse(fini)).toBe(false)
    expect(attendUneReponse({ ...fini, texte: 'À décider : rien.' })).toBe(false)
    expect(attendUneReponse({ ...fini, etat: 'interrompu', texte: 'À décider : A ?' })).toBe(false)
    expect(
      attendUneReponse({ ...fini, auteur: { type: 'utilisateur' }, texte: 'À décider : A ?' })
    ).toBe(false)
  })
})

describe('ce qu’un fil attend encore de l’utilisateur', () => {
  const agent = { type: 'agent', agentId: 'claude' }
  const message = (champs: object): Message =>
    ({ auteur: agent, etat: 'termine', texte: '', ...champs }) as unknown as Message
  const reponse = message({ auteur: { type: 'utilisateur' } })
  const passage = message({ auteur: { type: 'application' }, debutDePassage: true })
  const proposant = (etat: EtatProposition): Message => message({ propositions: [{ etat }] })
  const echec = message({ etat: 'erreur' })

  it('ne compte que ce qui suit sa dernière réponse', () => {
    expect(filAttend([proposant('a_valider'), message({})])).toBe(true)
    expect(filAttend([proposant('a_valider'), reponse, message({})])).toBe(false)
    expect(propositionsAValider([proposant('a_valider'), reponse, proposant('a_valider')])).toBe(1)
  })

  it('ne retient ni un tour encore en cours, ni une proposition classée', () => {
    const enCours = message({ etat: 'en_cours', propositions: [{ etat: 'a_valider' }] })
    expect(filAttend([reponse, proposant('enregistree'), enCours])).toBe(false)
  })

  it('oublie l’échec d’un passage relayé par le suivant, pas sa question', () => {
    expect(filAttend([passage, echec, passage, proposant('ecartee')])).toBe(false)
    expect(filAttend([passage, proposant('a_valider'), passage, message({})])).toBe(true)
    expect(filAttend([passage, echec])).toBe(true)
  })
})

describe('point du jour', () => {
  // Dates sans fuseau : heure locale du poste, comme `jourLocal`.
  const maintenant = new Date('2026-12-08T10:00:00')

  it('garde les missions finies depuis minuit la veille, les plus récentes d’abord', () => {
    const point = composerPointDuJour({
      missions: [
        mission({ id: 'avant-hier', fin: '2026-12-06T23:59:00' }),
        mission({
          id: 'hier-matin',
          fin: '2026-12-07T00:30:00',
          compteRendu: 'À décider : A ou B'
        }),
        mission({ id: 'ce-matin', etat: 'echouee', fin: '2026-12-08T09:00:00' }),
        mission({ id: 'en-cours', etat: 'en_cours', fin: null })
      ],
      questionnaires: [],
      tours: [],
      maintenant
    })
    expect(point.depuis).toBe(new Date('2026-12-07T00:00:00').toISOString())
    expect(point.missionsFinies.map((m) => m.missionId)).toEqual(['ce-matin', 'hier-matin'])
    expect(point.missionsFinies[1]).toMatchObject({ aDecider: 'A ou B', nonVerifie: null })
    expect(point.missionsFinies[0].etat).toBe('echouee')
  })

  it('additionne le coût de la veille seulement', () => {
    const point = composerPointDuJour({
      missions: [],
      questionnaires: [],
      tours: [
        tour('2026-12-06T23:00:00', 100),
        tour('2026-12-07T01:00:00', 1.5),
        tour('2026-12-07T23:30:00', 2.25),
        tour('2026-12-08T08:00:00', 50)
      ],
      maintenant
    })
    expect(point.coutHierUsd).toBeCloseTo(3.75)
  })

  it('range les questionnaires du plus ancien au plus récent', () => {
    const q = (
      messageId: string,
      date: string
    ): ReturnType<typeof questionnairesSansReponse>[0] => ({
      filId: 'f',
      projetId: 'p1',
      messageId,
      date,
      nombreQuestions: 1
    })
    const point = composerPointDuJour({
      missions: [],
      questionnaires: [q('b', '2026-12-08T09:00:00Z'), q('a', '2026-12-01T09:00:00Z')],
      tours: [],
      maintenant
    })
    expect(point.questionnairesSansReponse.map((x) => x.messageId)).toEqual(['a', 'b'])
  })
})

describe('questionnaires sans réponse', () => {
  const fil = { id: 'f1', projetId: 'p1' } as Fil
  const questionnaire = {
    questions: [
      {
        intitule: 'Q',
        options: [
          { libelle: 'a', recommandee: true },
          { libelle: 'b', recommandee: false }
        ],
        choixMultiple: false
      }
    ]
  }
  function message(id: string, changement: Partial<Message> = {}): Message {
    return {
      id,
      filId: 'f1',
      auteur: { type: 'agent', agentId: 'claude' },
      texte: '',
      pieces: [],
      actions: [],
      etat: 'termine',
      date: `2026-12-08T0${id.length}:00:00Z`,
      coutUsd: null,
      ...changement
    }
  }

  it('garde ceux sans réponse, ni dans le fil ni en file, et pas un message en rédaction', () => {
    const messages = [
      message('q1', { questionnaire }),
      message('q2', { questionnaire }),
      message('r1', {
        auteur: { type: 'utilisateur' },
        reponsesQuestionnaire: { questionnaireId: 'q1', reponses: [] }
      }),
      message('q3', { questionnaire }),
      message('q4', { questionnaire, etat: 'en_cours' })
    ]
    const resultat = questionnairesSansReponse(fil, messages, (id) => id === 'q3')
    expect(resultat).toEqual([
      { filId: 'f1', projetId: 'p1', messageId: 'q2', date: messages[1].date, nombreQuestions: 1 }
    ])
  })
})
