import { motifDuNom, type LectureGardeFous } from '../accords/garde-fous'

// Les sites où aucun agent ne va, quel que soit le mode d'accord : ceux de la liste locale
// (`garde-fous.json`), et ceux dont l'adresse porte le nom d'une base protégée, car l'écran d'un
// logiciel métier écrit dans sa base. L'utilisateur, lui, y va comme il veut. Un filet : une adresse
// qui ne dit pas ce qu'elle ouvre (une adresse IP) doit être dans la liste.

const CODES = /(?:%[0-9a-f]{2})+/gi

function decoder(codes: string): string {
  try {
    return decodeURIComponent(codes)
  } catch {
    // Un code invalide n'en cache pas un valide à côté de lui.
    return codes.replace(/%[0-7][0-9a-f]/gi, (code) => decodeURIComponent(code))
  }
}

/** Les parties d'un chemin, comme un serveur peut les comprendre : « %2F » y sépare aussi, même
 *  codé deux fois. */
export function partiesDuChemin(chemin: string): string[] {
  let lu = chemin
  for (let passe = 0; passe < 3; passe++) lu = lu.replace(CODES, decoder)
  return lu.split(/[/\\;]/)
}

/** Pourquoi un agent ne va pas sur ce site ; `null` si rien ne l'interdit. */
export function interdictionDuSite(adresse: string, gardeFous: LectureGardeFous): string | null {
  if (!gardeFous.ok) {
    return `La liste locale des garde-fous est illisible (${gardeFous.erreur}) : aucun site ne s'ouvre tant que l'utilisateur ne l'a pas corrigée.`
  }
  const { hostname, pathname } = new URL(adresse)
  // « site.fr. » désigne le même hôte que « site.fr ».
  const hote = hostname.toLowerCase().replace(/\.$/, '')
  const { sitesInterdits, basesProtegees } = gardeFous.valeur
  const liste = sitesInterdits.some(
    (site) =>
      hote === site ||
      hote.endsWith(`.${site}`) ||
      // Un nom court du réseau et son nom complet : « serveur » et « serveur.domaine.fr ».
      (!site.includes('.') && hote.startsWith(`${site}.`))
  )
  const protege = basesProtegees.some((nom) => {
    const motif = motifDuNom(nom)
    const entier = new RegExp(`^${motif}$`, 'i')
    return (
      new RegExp(motif, 'i').test(hote) ||
      partiesDuChemin(pathname).some((partie) => entier.test(partie))
    )
  })
  if (!liste && !protege) return null
  return `${hote} est interdit au navigateur des agents, quel que soit le mode d'accord. N'y va par aucun autre moyen : l'utilisateur y agit lui-même.`
}
