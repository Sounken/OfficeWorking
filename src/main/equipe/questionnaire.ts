import { z } from 'zod'
import {
  QUESTIONNAIRE_INTITULE_MAX,
  QUESTIONNAIRE_LIBELLE_MAX,
  QUESTIONNAIRE_OPTIONS_MAX,
  QUESTIONNAIRE_OPTIONS_MIN,
  QUESTIONNAIRE_QUESTIONS_MAX,
  type Questionnaire
} from '@shared/contrat'

// Le questionnaire que le chef d'équipe pose par `poser_questionnaire` : forme de l'appel et
// règles qui le rendent affichable. Les bornes sont celles du contrat, partagées avec la fenêtre.

const OPTION = z.object({
  libelle: z
    .string()
    .min(1)
    .max(QUESTIONNAIRE_LIBELLE_MAX)
    .describe('Le choix, en quelques mots.'),
  recommandee: z
    .boolean()
    .optional()
    .describe("Vrai pour l'option que tu recommandes : elle est cochée d'avance.")
})

const QUESTION = z.object({
  intitule: z
    .string()
    .min(1)
    .max(QUESTIONNAIRE_INTITULE_MAX)
    .describe('La décision demandée, en une phrase.'),
  options: z
    .array(OPTION)
    .min(QUESTIONNAIRE_OPTIONS_MIN)
    .max(QUESTIONNAIRE_OPTIONS_MAX)
    .describe('Les choix possibles. Ne propose pas « Autre » : une zone de texte libre suit toujours.'),
  choixMultiple: z
    .boolean()
    .optional()
    .describe('Vrai si plusieurs options peuvent être cochées ; faux (défaut) pour un seul choix.')
})

/** Forme de l'appel, pour le serveur MCP : le SDK la contrôle avant d'appeler l'outil. */
export const FORME_QUESTIONNAIRE = {
  questions: z
    .array(QUESTION)
    .min(1)
    .max(QUESTIONNAIRE_QUESTIONS_MAX)
    .describe('Les décisions à prendre, dans l\'ordre où elles seront numérotées.')
}

const SCHEMA_QUESTIONNAIRE = z.object(FORME_QUESTIONNAIRE)

/** Une phrase de refus, que le chef reçoit comme une erreur d'outil. */
export class ErreurQuestionnaire extends Error {}

function enUneLigne(texte: string): string {
  return texte.replace(/\s+/g, ' ').trim()
}

/** Contrôle l'appel (aussi quand le serveur ne l'a pas fait) et en tire le questionnaire à
 *  afficher : textes nettoyés, options sans doublon, au plus une recommandation par question à
 *  choix unique. Lève `ErreurQuestionnaire` en une phrase sinon. */
export function construireQuestionnaire(entree: unknown): Questionnaire {
  const lu = SCHEMA_QUESTIONNAIRE.safeParse(entree)
  if (!lu.success) {
    const probleme = lu.error.issues[0]
    const endroit = probleme?.path.length ? ` (${probleme.path.join('.')})` : ''
    throw new ErreurQuestionnaire(
      `Questionnaire refusé${endroit} : ${probleme?.message ?? 'forme illisible'}.`
    )
  }
  return {
    questions: lu.data.questions.map((question, rang) => {
      const numero = rang + 1
      const intitule = enUneLigne(question.intitule)
      if (intitule === '') throw new ErreurQuestionnaire(`La question ${numero} n'a pas d'intitulé.`)
      const options = question.options.map((option) => ({
        libelle: enUneLigne(option.libelle),
        recommandee: option.recommandee === true
      }))
      if (options.some((option) => option.libelle === '')) {
        throw new ErreurQuestionnaire(`La question ${numero} a une option vide.`)
      }
      const vus = new Set<string>()
      for (const option of options) {
        const cle = option.libelle.toLocaleLowerCase('fr-FR')
        if (vus.has(cle)) {
          throw new ErreurQuestionnaire(
            `La question ${numero} propose deux fois l'option « ${option.libelle} ».`
          )
        }
        vus.add(cle)
      }
      const choixMultiple = question.choixMultiple === true
      if (!choixMultiple && options.filter((option) => option.recommandee).length > 1) {
        throw new ErreurQuestionnaire(
          `La question ${numero} est à choix unique : une seule option peut être recommandée.`
        )
      }
      return { intitule, options, choixMultiple }
    })
  }
}
