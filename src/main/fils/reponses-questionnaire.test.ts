import { describe, expect, it } from 'vitest'
import { QUESTIONNAIRE_COMMENTAIRE_MAX, type Questionnaire } from '@shared/contrat'
import { texteDesReponses, validerReponses } from './reponses-questionnaire'

const questionnaire: Questionnaire = {
  questions: [
    {
      intitule: 'Quel format pour le rapport ?',
      options: [
        { libelle: 'PDF', recommandee: true },
        { libelle: 'Word', recommandee: false }
      ],
      choixMultiple: false
    },
    {
      intitule: 'Quels destinataires ?',
      options: [
        { libelle: 'Présidence', recommandee: true },
        { libelle: 'Bureau', recommandee: false },
        { libelle: 'Commission', recommandee: false }
      ],
      choixMultiple: true
    }
  ]
}

describe('validerReponses', () => {
  it('accepte une réponse par question, choix triés et commentaire nettoyé', () => {
    const resultat = validerReponses(questionnaire, [
      { choix: [0], commentaire: '  plutôt PDF  ' },
      { choix: [2, 0], commentaire: '' }
    ])
    expect(resultat).toEqual({
      valide: true,
      reponses: [
        { choix: [0], commentaire: 'plutôt PDF' },
        { choix: [0, 2], commentaire: '' }
      ]
    })
  })

  it('accepte une question laissée sans choix', () => {
    const resultat = validerReponses(questionnaire, [
      { choix: [], commentaire: 'à discuter' },
      { choix: [], commentaire: '' }
    ])
    expect(resultat.valide).toBe(true)
  })

  it('refuse ce qui n’est pas une liste, ou une liste de la mauvaise longueur', () => {
    expect(validerReponses(questionnaire, undefined)).toMatchObject({ valide: false })
    expect(validerReponses(questionnaire, {})).toMatchObject({ valide: false })
    expect(validerReponses(questionnaire, [{ choix: [0], commentaire: '' }])).toMatchObject({
      valide: false,
      erreur: expect.stringContaining('2 attendues')
    })
  })

  it('refuse une réponse mal formée', () => {
    const base = { choix: [0], commentaire: '' }
    for (const mauvaise of [null, 'PDF', { choix: 0, commentaire: '' }, { choix: [0] }]) {
      expect(validerReponses(questionnaire, [mauvaise, base])).toMatchObject({
        valide: false,
        erreur: expect.stringContaining('question 1')
      })
    }
  })

  it('refuse un choix qui n’existe pas ou qui n’est pas un entier', () => {
    for (const choix of [[2], [-1], [0.5], ['0'], [Number.NaN]]) {
      expect(
        validerReponses(questionnaire, [
          { choix, commentaire: '' },
          { choix: [], commentaire: '' }
        ])
      ).toMatchObject({ valide: false })
    }
  })

  it('refuse un choix en double', () => {
    expect(
      validerReponses(questionnaire, [
        { choix: [], commentaire: '' },
        { choix: [1, 1], commentaire: '' }
      ])
    ).toMatchObject({ valide: false, erreur: expect.stringContaining('double') })
  })

  it('refuse plusieurs choix sur une question à choix unique', () => {
    expect(
      validerReponses(questionnaire, [
        { choix: [0, 1], commentaire: '' },
        { choix: [], commentaire: '' }
      ])
    ).toMatchObject({ valide: false, erreur: expect.stringContaining('un seul choix') })
  })

  it('borne le commentaire', () => {
    const exact = 'a'.repeat(QUESTIONNAIRE_COMMENTAIRE_MAX)
    const base = { choix: [], commentaire: '' }
    expect(validerReponses(questionnaire, [{ ...base, commentaire: exact }, base]).valide).toBe(
      true
    )
    expect(validerReponses(questionnaire, [{ ...base, commentaire: exact + 'a' }, base])).toMatchObject(
      { valide: false }
    )
  })
})

describe('texteDesReponses', () => {
  it('numérote les questions, liste les choix et ajoute le commentaire', () => {
    const texte = texteDesReponses(questionnaire, [
      { choix: [1], commentaire: 'Word, c’est ce que lit la Présidence.' },
      { choix: [0, 2], commentaire: '' }
    ])
    expect(texte).toBe(
      [
        'Mes réponses au questionnaire :',
        '',
        '1. Quel format pour le rapport ?',
        'Choix : Word',
        'Commentaire : Word, c’est ce que lit la Présidence.',
        '',
        '2. Quels destinataires ?',
        'Choix : Présidence ; Commission'
      ].join('\n')
    )
  })

  it('dit « aucun » quand rien n’est coché, sans ligne de commentaire vide', () => {
    const texte = texteDesReponses(questionnaire, [
      { choix: [], commentaire: 'à voir' },
      { choix: [], commentaire: '' }
    ])
    expect(texte).toContain('1. Quel format pour le rapport ?\nChoix : aucun\nCommentaire : à voir')
    expect(texte).toContain('2. Quels destinataires ?\nChoix : aucun')
    expect(texte.match(/Commentaire/g)).toHaveLength(1)
  })
})
