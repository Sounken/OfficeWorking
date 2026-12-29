import type { Fil, Projet } from '@shared/contrat'
import { creerMagasin } from '@renderer/lib/magasin'

export const TRIS_PROJETS = ['ajout', 'activite', 'nom'] as const
export type TriProjets = (typeof TRIS_PROJETS)[number]

export const LIBELLES_TRI: Record<TriProjets, string> = {
  ajout: "Ordre d'ajout",
  activite: 'Activité récente',
  nom: 'Nom'
}

export const magasinTri = creerMagasin<TriProjets>(
  'officeworking.tri-projets',
  (brut) => TRIS_PROJETS.find((tri) => JSON.stringify(tri) === brut) ?? 'ajout'
)

/** Sans casse ni accents, comme la recherche dans les fils. */
function simplifier(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** Les projets dont le nom contient le texte cherché, dans l'ordre choisi. Un projet sans fil n'a
 *  pour activité que son ajout. */
export function projetsAffiches(
  projets: readonly Projet[],
  fils: readonly Fil[],
  recherche: string,
  tri: TriProjets
): Projet[] {
  const cherche = simplifier(recherche.trim())
  const retenus = projets.filter((projet) => simplifier(projet.nom).includes(cherche))
  if (tri === 'ajout') return retenus
  if (tri === 'nom') {
    return retenus.sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true }))
  }
  const activite = new Map(retenus.map((projet) => [projet.id, projet.ajouteLe]))
  for (const fil of fils) {
    const connue = activite.get(fil.projetId)
    if (connue !== undefined && fil.modifieLe > connue) activite.set(fil.projetId, fil.modifieLe)
  }
  return retenus.sort((a, b) => (activite.get(b.id) ?? '').localeCompare(activite.get(a.id) ?? ''))
}
