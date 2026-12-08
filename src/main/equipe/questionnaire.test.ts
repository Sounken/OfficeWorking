import { describe, expect, it } from 'vitest'
import {
  QUESTIONNAIRE_INTITULE_MAX,
  QUESTIONNAIRE_LIBELLE_MAX,
  QUESTIONNAIRE_OPTIONS_MAX,
  QUESTIONNAIRE_QUESTIONS_MAX
} from '@shared/contrat'
import { construireQuestionnaire } from './questionnaire'

const question = {
  intitule: 'Quel format pour le rapport ?',
  options: [{ libelle: 'PDF', recommandee: true }, { libelle: 'Word' }]
}

describe('construireQuestionnaire', () => {
  it('accepte un questionnaire valide et complète les valeurs par défaut', () => {
    expect(construireQuestionnaire({ questions: [question] })).toEqual({
      questions: [
        {
          intitule: 'Quel format pour le rapport ?',
          options: [
            { libelle: 'PDF', recommandee: true },
            { libelle: 'Word', recommandee: false }
          ],
          choixMultiple: false
        }
      ]
    })
  })

  it('nettoie les espaces des textes', () => {
    const resultat = construireQuestionnaire({
      questions: [
        {
          intitule: '  Quel   format\n pour le rapport ?  ',
          options: [{ libelle: ' PDF ' }, { libelle: 'Word' }]
        }
      ]
    })
    expect(resultat.questions[0]?.intitule).toBe('Quel format pour le rapport ?')
    expect(resultat.questions[0]?.options[0]?.libelle).toBe('PDF')
  })

  it('refuse un questionnaire absent, vide ou mal formé', () => {
    expect(() => construireQuestionnaire(undefined)).toThrow(/refusé/)
    expect(() => construireQuestionnaire({})).toThrow(/refusé/)
    expect(() => construireQuestionnaire({ questions: [] })).toThrow(/refusé/)
    expect(() => construireQuestionnaire({ questions: 'oui' })).toThrow(/refusé/)
    expect(() => construireQuestionnaire({ questions: [{ intitule: 'Q', options: 'PDF' }] })).toThrow(
      /refusé/
    )
  })

  it('borne le nombre de questions', () => {
    const exact = Array.from({ length: QUESTIONNAIRE_QUESTIONS_MAX }, () => question)
    expect(construireQuestionnaire({ questions: exact }).questions).toHaveLength(
      QUESTIONNAIRE_QUESTIONS_MAX
    )
    expect(() => construireQuestionnaire({ questions: [...exact, question] })).toThrow(/refusé/)
  })

  it("borne la longueur de l'intitulé et des libellés", () => {
    const longIntitule = 'a'.repeat(QUESTIONNAIRE_INTITULE_MAX + 1)
    expect(() =>
      construireQuestionnaire({ questions: [{ ...question, intitule: longIntitule }] })
    ).toThrow(/refusé/)
    const longLibelle = 'a'.repeat(QUESTIONNAIRE_LIBELLE_MAX + 1)
    expect(() =>
      construireQuestionnaire({
        questions: [{ ...question, options: [{ libelle: longLibelle }, { libelle: 'Word' }] }]
      })
    ).toThrow(/refusé/)
  })

  it("exige entre deux et huit options", () => {
    expect(() =>
      construireQuestionnaire({ questions: [{ ...question, options: [{ libelle: 'PDF' }] }] })
    ).toThrow(/refusé/)
    const neuf = Array.from({ length: QUESTIONNAIRE_OPTIONS_MAX + 1 }, (_, i) => ({
      libelle: `Option ${i}`
    }))
    expect(() => construireQuestionnaire({ questions: [{ ...question, options: neuf }] })).toThrow(
      /refusé/
    )
  })

  it('refuse un intitulé ou une option faits seulement d’espaces', () => {
    expect(() =>
      construireQuestionnaire({ questions: [{ ...question, intitule: '   ' }] })
    ).toThrow(/question 1/)
    expect(() =>
      construireQuestionnaire({
        questions: [question, { ...question, options: [{ libelle: 'PDF' }, { libelle: '  ' }] }]
      })
    ).toThrow(/question 2 a une option vide/)
  })

  it('refuse deux options identiques, sans tenir compte de la casse', () => {
    expect(() =>
      construireQuestionnaire({
        questions: [{ ...question, options: [{ libelle: 'PDF' }, { libelle: ' pdf ' }] }]
      })
    ).toThrow(/deux fois/)
  })

  it('refuse deux recommandations sur un choix unique, pas sur un choix multiple', () => {
    const deux = [
      { libelle: 'PDF', recommandee: true },
      { libelle: 'Word', recommandee: true }
    ]
    expect(() => construireQuestionnaire({ questions: [{ ...question, options: deux }] })).toThrow(
      /une seule option peut être recommandée/
    )
    const multiple = construireQuestionnaire({
      questions: [{ ...question, options: deux, choixMultiple: true }]
    })
    expect(multiple.questions[0]?.choixMultiple).toBe(true)
    expect(multiple.questions[0]?.options.every((option) => option.recommandee)).toBe(true)
  })

  it("n'accepte aucune recommandation comme valide", () => {
    const resultat = construireQuestionnaire({
      questions: [{ ...question, options: [{ libelle: 'PDF' }, { libelle: 'Word' }] }]
    })
    expect(resultat.questions[0]?.options.some((option) => option.recommandee)).toBe(false)
  })
})
