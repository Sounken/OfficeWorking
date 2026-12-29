import {
  NOM_ESPACE_MAX,
  OUTILS_ESPACE,
  TEINTES_AGENT,
  type Espace,
  type SaisieEspace
} from '@shared/contrat'

export type EspaceValide =
  { valide: true; espace: Omit<Espace, 'id'> } | { valide: false; erreur: string }

/** Vérifie ce qui vient de la fenêtre ; les autres espaces du projet ne portent pas ce nom. */
export function validerEspace(saisie: SaisieEspace, existants: readonly Espace[]): EspaceValide {
  const nom = typeof saisie.nom === 'string' ? saisie.nom.replace(/\s+/g, ' ').trim() : ''
  if (nom === '') return { valide: false, erreur: "L'espace doit avoir un nom." }
  if ([...nom].length > NOM_ESPACE_MAX) {
    return {
      valide: false,
      erreur: `Le nom d'un espace fait ${NOM_ESPACE_MAX} caractères au plus.`
    }
  }
  const pris = existants.some(
    (espace) =>
      espace.projetId === saisie.projetId &&
      espace.id !== saisie.id &&
      espace.nom.localeCompare(nom, 'fr', { sensitivity: 'base' }) === 0
  )
  if (pris) return { valide: false, erreur: `Ce projet a déjà un espace « ${nom} ».` }
  const teinte = TEINTES_AGENT.find((connue) => connue === saisie.teinte)
  if (!teinte) return { valide: false, erreur: "Cette couleur n'existe pas." }
  const outil = OUTILS_ESPACE.find((connu) => connu === saisie.outil) ?? null
  if (outil !== saisie.outil) return { valide: false, erreur: "Cet outil n'existe pas." }
  return { valide: true, espace: { projetId: saisie.projetId, nom, teinte, outil } }
}
