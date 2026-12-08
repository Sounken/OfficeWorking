import { TITRE_FIL_MAX } from './contrat'

// Titre d'un fil donné par l'utilisateur : même règle dans la fenêtre (avant l'envoi) et dans
// le moteur (qui fait foi). Fonction pure.

export type TitreValide = { valide: true; titre: string } | { valide: false; erreur: string }

/** Ramène le titre sur une ligne (espaces multiples, retours à la ligne) et le borne. */
export function validerTitreFil(titre: unknown): TitreValide {
  if (typeof titre !== 'string') return { valide: false, erreur: 'Le titre est illisible.' }
  const surUneLigne = titre.replace(/\s+/g, ' ').trim()
  if (surUneLigne === '') return { valide: false, erreur: 'Le titre ne peut pas être vide.' }
  // Compté en caractères affichés : un emoji compte pour un.
  const longueur = [...surUneLigne].length
  if (longueur > TITRE_FIL_MAX) {
    return {
      valide: false,
      erreur: `Le titre fait ${longueur} caractères : ${TITRE_FIL_MAX} au plus.`
    }
  }
  return { valide: true, titre: surUneLigne }
}
