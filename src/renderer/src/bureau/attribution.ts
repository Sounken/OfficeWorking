// Qui s'assoit où. Un agent qui porte le prénom d'une figure de la série prend un poste de la
// zone de cette figure ; les autres se répartissent ensuite en tournant entre les îlots et les
// zones, pour que le bureau se remplisse partout à la fois. Fonction pure : la même équipe donne
// toujours les mêmes places, donc chacun garde la sienne tant que l'équipe ne change pas.
import { ZONE_DE_FIGURE, figureDe, type ZoneDePoste } from './figures'

export interface MembreEquipe {
  id: string
  prenom: string
  /** Son métier en quelques mots (« Développeuse React ») : il fixe de quoi il parle. */
  role?: string
}

/** Un poste de travail du plan : son numéro, sa zone et l'îlot (groupe de bureaux) dont il fait
 *  partie. L'ordre de la liste départage deux postes également libres. */
export interface PosteAAttribuer {
  poste: number
  zone: ZoneDePoste
  ilot: number
}

/** Numéro de poste de chaque agent installé ; un agent absent de la table n'a pas de poste. */
export function attribuerPostes(
  equipe: readonly MembreEquipe[],
  postes: readonly PosteAAttribuer[]
): Map<string, number> {
  const attribution = new Map<string, number>()
  const libres = [...postes]
  const parIlot = new Map<number, number>()
  const parZone = new Map<ZoneDePoste, number>()
  const installer = (agentId: string, choisi: PosteAAttribuer): void => {
    attribution.set(agentId, choisi.poste)
    libres.splice(libres.indexOf(choisi), 1)
    parIlot.set(choisi.ilot, (parIlot.get(choisi.ilot) ?? 0) + 1)
    parZone.set(choisi.zone, (parZone.get(choisi.zone) ?? 0) + 1)
  }
  // L'îlot compte avant la zone : un agent de plus dans un îlot pèse plus que tous les écarts de
  // zone possibles.
  const occupation = (p: PosteAAttribuer): number =>
    (parIlot.get(p.ilot) ?? 0) * (postes.length + 1) + (parZone.get(p.zone) ?? 0)

  // Les figures d'abord, pour qu'un autre agent ne leur prenne pas leur place.
  for (const membre of equipe) {
    const figure = figureDe(membre.prenom)
    if (figure === null) continue
    const choisi = libres.find((p) => p.zone === ZONE_DE_FIGURE[figure])
    if (choisi) installer(membre.id, choisi)
  }

  // Puis chacun des autres prend un poste de l'îlot le moins occupé, et à égalité de la zone la
  // moins occupée : aucun îlot ne se remplit pendant qu'un autre reste vide.
  for (const membre of equipe) {
    if (attribution.has(membre.id)) continue
    let choisi: PosteAAttribuer | null = null
    for (const p of libres) {
      if (choisi === null || occupation(p) < occupation(choisi)) choisi = p
    }
    if (choisi === null) break
    installer(membre.id, choisi)
  }
  return attribution
}
