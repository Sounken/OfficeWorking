// Les figures de la série dont le bureau s'inspire. Un agent qui porte l'un de ces prénoms prend
// l'apparence de la figure (`personnages.ts`) et s'installe dans sa zone du bureau (`plan.ts`).
// Tout autre agent garde une apparence tirée de son identifiant et prend un poste libre.

import { identifiantDepuisPrenom } from '@shared/identifiant-agent'

export const FIGURES = [
  'dwight',
  'jim',
  'pam',
  'kelly',
  'kevin',
  'ryan',
  'oscar',
  'andy',
  'darryl'
] as const
export type Figure = (typeof FIGURES)[number]

/** Les zones où se trouvent des postes de travail. */
export const ZONES_DE_POSTE = [
  'accueil',
  'vente',
  'comptabilite',
  'open-space',
  'salle-de-reunion',
  'bureau-ferme'
] as const
export type ZoneDePoste = (typeof ZONES_DE_POSTE)[number]

/** Où travaille chaque figure : l'accueil, la grappe des commerciaux (deux bureaux en long, face
 *  à face, et l'alternant de Dwight au troisième, au bout), le coin de la comptabilité, le reste
 *  de l'open space, et le partenaire de réflexion dans la salle de réunion, où l'on réfléchit à
 *  plusieurs. Le plan s'arrête à la cuisine : il n'a pas d'annexe ni d'entrepôt ; Darryl, qui
 *  dans la série tient l'entrepôt, a le bureau fermé du bas à droite, à l'écart de l'open space. */
export const ZONE_DE_FIGURE: Record<Figure, ZoneDePoste> = {
  pam: 'accueil',
  jim: 'vente',
  dwight: 'vente',
  ryan: 'vente',
  kevin: 'comptabilite',
  kelly: 'open-space',
  oscar: 'salle-de-reunion',
  andy: 'open-space',
  darryl: 'bureau-ferme'
}

/** La figure que désigne un prénom, sans tenir compte des majuscules ni des accents. */
export function figureDe(prenom: string): Figure | null {
  const cle = identifiantDepuisPrenom(prenom)
  return FIGURES.find((figure) => figure === cle) ?? null
}
