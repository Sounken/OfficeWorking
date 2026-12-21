import type { LignesChangees } from '@shared/contrat'

// Lignes ajoutées et retirées par une modification de fichier, d'après le résultat détaillé que
// Claude Code joint à la réponse de l'outil (`tool_use_result`). Ce détail n'est pas garanti par
// le SDK : une forme inattendue donne `null`, jamais une erreur.

const OUTILS = new Set(['Edit', 'MultiEdit', 'Write'])

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function nombreDeLignes(contenu: string): number {
  if (contenu === '') return 0
  return contenu.replace(/\r?\n$/, '').split('\n').length
}

export function lignesChangees(outil: string, resultat: unknown): LignesChangees | null {
  if (!OUTILS.has(outil) || !estObjet(resultat) || !Array.isArray(resultat.structuredPatch)) {
    return null
  }
  // Fichier créé : pas de diff, tout son contenu est ajouté.
  if (resultat.type === 'create' && typeof resultat.content === 'string') {
    return { ajouts: nombreDeLignes(resultat.content), suppressions: 0 }
  }
  let ajouts = 0
  let suppressions = 0
  for (const morceau of resultat.structuredPatch as unknown[]) {
    if (!estObjet(morceau) || !Array.isArray(morceau.lines)) return null
    for (const ligne of morceau.lines as unknown[]) {
      if (typeof ligne !== 'string') return null
      if (ligne.startsWith('+')) ajouts += 1
      else if (ligne.startsWith('-')) suppressions += 1
    }
  }
  // Diff vide : rien n'a changé, ou Claude Code n'a pas pu le calculer. On ne sait pas.
  return ajouts + suppressions > 0 ? { ajouts, suppressions } : null
}
