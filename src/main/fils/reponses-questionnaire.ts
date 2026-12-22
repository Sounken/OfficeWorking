import {
  QUESTIONNAIRE_COMMENTAIRE_MAX,
  type Questionnaire,
  type ReponseQuestion
} from '@shared/contrat'

// Réponses de l'utilisateur à un questionnaire du chef : ce qui vient de la fenêtre est
// contrôlé ici, puis mis en forme dans le message qui relance le chef. Fonctions pures.

export type ReponsesValidees =
  { valide: true; reponses: ReponseQuestion[] } | { valide: false; erreur: string }

function estUnObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

/** Une réponse par question, dans l'ordre ; des choix qui existent, sans doublon, un seul pour
 *  une question à choix unique ; un commentaire de longueur bornée. Les choix sont rendus triés
 *  dans l'ordre des options, le commentaire sans espaces autour. */
export function validerReponses(questionnaire: Questionnaire, entree: unknown): ReponsesValidees {
  const refus = (erreur: string): ReponsesValidees => ({ valide: false, erreur })
  if (!Array.isArray(entree)) return refus('Les réponses sont illisibles.')
  if (entree.length !== questionnaire.questions.length) {
    return refus(`Il faut une réponse par question (${questionnaire.questions.length} attendues).`)
  }
  const reponses: ReponseQuestion[] = []
  for (const [rang, question] of questionnaire.questions.entries()) {
    const numero = rang + 1
    const brute: unknown = entree[rang]
    if (
      !estUnObjet(brute) ||
      !Array.isArray(brute.choix) ||
      typeof brute.commentaire !== 'string'
    ) {
      return refus(`La réponse à la question ${numero} est illisible.`)
    }
    const choix: number[] = []
    for (const candidat of brute.choix as unknown[]) {
      if (
        typeof candidat !== 'number' ||
        !Number.isInteger(candidat) ||
        candidat < 0 ||
        candidat >= question.options.length
      ) {
        return refus(`La question ${numero} a un choix qui n'existe pas.`)
      }
      choix.push(candidat)
    }
    if (new Set(choix).size !== choix.length) {
      return refus(`La question ${numero} a un choix en double.`)
    }
    if (!question.choixMultiple && choix.length > 1) {
      return refus(`La question ${numero} n'accepte qu'un seul choix.`)
    }
    const commentaire = brute.commentaire.trim()
    if (commentaire.length > QUESTIONNAIRE_COMMENTAIRE_MAX) {
      return refus(
        `Le commentaire de la question ${numero} dépasse ${QUESTIONNAIRE_COMMENTAIRE_MAX} caractères.`
      )
    }
    reponses.push({ choix: choix.toSorted((a, b) => a - b), commentaire })
  }
  return { valide: true, reponses }
}

/** Le message de l'utilisateur, lisible tel quel dans le fil et par le chef : pour chaque question
 *  son numéro, son intitulé, les choix et le commentaire éventuel. */
export function texteDesReponses(
  questionnaire: Questionnaire,
  reponses: ReponseQuestion[]
): string {
  const blocs = questionnaire.questions.map((question, rang) => {
    const reponse = reponses[rang]
    const choisis = (reponse?.choix ?? []).flatMap((i) => {
      const option = question.options[i]
      return option ? [option.libelle] : []
    })
    const lignes = [
      `${rang + 1}. ${question.intitule}`,
      `Choix : ${choisis.length > 0 ? choisis.join(' ; ') : 'aucun'}`
    ]
    if (reponse?.commentaire) lignes.push(`Commentaire : ${reponse.commentaire}`)
    return lignes.join('\n')
  })
  return ['Mes réponses au questionnaire :', ...blocs].join('\n\n')
}
