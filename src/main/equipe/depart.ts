import { createHash } from 'crypto'
import type { LigneDifference, MiseAJourFiche } from '@shared/contrat'
import { ecrireFiche, lireFiche } from './fiche'

// Une fiche installée suit l'équipe de départ tant que l'utilisateur ne l'a pas modifiée. Pour le
// savoir, l'application retient l'empreinte de la version de départ dont vient chaque fiche : une
// fiche dont l'empreinte est encore celle-là n'a pas été touchée. Une fiche sans empreinte connue
// (installation d'avant ce suivi) est traitée comme modifiée : elle n'est jamais remplacée seule.

export interface FicheBrute {
  id: string
  contenu: string
}

/** Ce que l'application retient de l'équipe de départ (`<données>\equipe-depart.json`). */
export interface SuiviDepart {
  /** Par agent : empreinte de la version de départ dont vient la fiche installée (`origine`), et
   *  celle d'une version de départ que l'utilisateur a refusée (`refusee`). */
  fiches: Record<string, { origine?: string; refusee?: string }>
  /** Agents de départ que l'utilisateur ne veut pas : nouvel agent refusé, ou agent supprimé. */
  ecartes: string[]
  /** Installation neuve dont l'utilisateur n'a pas encore choisi l'équipe : seul le chef est
   *  installé. Absent pour toute installation d'avant le premier lancement choisi. */
  aComposer?: true
}

export const SUIVI_VIDE: SuiviDepart = { fiches: {}, ecartes: [] }

/** Le drapeau `aComposer` passe d'un suivi à l'autre tant que la composition n'est pas faite. */
function drapeau(suivi: SuiviDepart): Pick<SuiviDepart, 'aComposer'> {
  return suivi.aComposer === true ? { aComposer: true } : {}
}

/** Rend le suivi lu sur le disque s'il a la bonne forme, `null` sinon. */
export function suiviValide(valeur: unknown): SuiviDepart | null {
  if (typeof valeur !== 'object' || valeur === null) return null
  const { fiches, ecartes, aComposer } = valeur as Record<string, unknown>
  if (typeof fiches !== 'object' || fiches === null || Array.isArray(fiches)) return null
  if (!Array.isArray(ecartes) || !ecartes.every((id) => typeof id === 'string')) return null
  if (aComposer !== undefined && aComposer !== true) return null
  const propres: SuiviDepart['fiches'] = {}
  for (const [id, entree] of Object.entries(fiches as Record<string, unknown>)) {
    if (typeof entree !== 'object' || entree === null) return null
    const { origine, refusee } = entree as Record<string, unknown>
    if (origine !== undefined && typeof origine !== 'string') return null
    if (refusee !== undefined && typeof refusee !== 'string') return null
    propres[id] = {
      ...(origine !== undefined ? { origine } : {}),
      ...(refusee !== undefined ? { refusee } : {})
    }
  }
  return { fiches: propres, ecartes: [...ecartes], ...(aComposer === true ? { aComposer } : {}) }
}

/** Empreinte du sens d'une fiche, pas de sa mise en forme : une fiche réenregistrée sans
 *  changement depuis la page Équipe, ou passée en fins de ligne Windows, reste intacte.
 *  `null` pour une fiche illisible, qui ne peut donc jamais passer pour intacte. */
export function empreinteFiche(id: string, contenu: string): string | null {
  let forme: string
  try {
    forme = ecrireFiche(lireFiche(`${id}.md`, contenu))
  } catch {
    return null
  }
  return createHash('sha256').update(forme, 'utf8').digest('hex')
}

export function empreinteDeDepart(fiche: FicheBrute): string {
  const empreinte = empreinteFiche(fiche.id, fiche.contenu)
  if (empreinte === null) {
    throw new Error(`La fiche de départ « ${fiche.id}.md » est illisible.`)
  }
  return empreinte
}

export interface ExamenEquipe {
  /** Fiches intactes à remplacer par leur nouvelle version de départ. */
  aEcrire: FicheBrute[]
  suivi: SuiviDepart
  /** Ce qui attend une décision de l'utilisateur. */
  propositions: MiseAJourFiche[]
}

/** Compare l'installation à l'équipe de départ. Ne modifie pas le suivi reçu. */
export function examinerEquipe(
  installees: FicheBrute[],
  departs: FicheBrute[],
  suivi: SuiviDepart
): ExamenEquipe {
  const fiches: SuiviDepart['fiches'] = { ...suivi.fiches }
  const aEcrire: FicheBrute[] = []
  const propositions: MiseAJourFiche[] = []

  for (const depart of departs) {
    const empreinteDepart = empreinteDeDepart(depart)
    const installee = installees.find((fiche) => fiche.id === depart.id)
    const connu = suivi.fiches[depart.id] ?? {}

    if (installee === undefined) {
      // Avant la composition, les agents absents attendent le choix du premier lancement.
      if (suivi.aComposer !== true && !suivi.ecartes.includes(depart.id)) {
        propositions.push(proposition('nouvel_agent', depart, null))
      }
      continue
    }
    const empreinteInstallee = empreinteFiche(installee.id, installee.contenu)
    if (empreinteInstallee === empreinteDepart) {
      fiches[depart.id] = { origine: empreinteDepart }
    } else if (connu.origine !== undefined && empreinteInstallee === connu.origine) {
      aEcrire.push(depart)
      fiches[depart.id] = { origine: empreinteDepart }
    } else if (connu.refusee !== empreinteDepart) {
      propositions.push(proposition('nouvelle_version', depart, installee.contenu))
    }
  }
  return {
    aEcrire,
    suivi: { fiches, ecartes: [...suivi.ecartes], ...drapeau(suivi) },
    propositions
  }
}

/** L'identifiant du chef d'équipe de départ ; lève une erreur s'il n'y en a pas exactement un. */
export function chefDeDepart(departs: FicheBrute[]): FicheBrute {
  const chefs = departs.filter((fiche) => lireFiche(`${fiche.id}.md`, fiche.contenu).estChef)
  if (chefs.length !== 1) {
    throw new Error("L'équipe de départ doit avoir exactement un chef d'équipe.")
  }
  return chefs[0]
}

export interface Installation {
  aEcrire: FicheBrute[]
  suivi: SuiviDepart
}

/** Installation neuve : le chef seul, l'équipe reste à choisir par l'utilisateur. */
export function installationNeuve(departs: FicheBrute[]): Installation {
  const chef = chefDeDepart(departs)
  return {
    aEcrire: [chef],
    suivi: {
      fiches: { [chef.id]: { origine: empreinteDeDepart(chef) } },
      ecartes: [],
      aComposer: true
    }
  }
}

/** Le chef de départ seul, intact, sans suivi : l'installation neuve d'une version qui écrivait la
 *  fiche avant le suivi, coupée entre les deux. À reprendre comme neuve, pas comme ancienne. */
export function installationInterrompue(installees: FicheBrute[], departs: FicheBrute[]): boolean {
  if (installees.length !== 1) return false
  const chef = chefDeDepart(departs)
  const [seule] = installees
  return seule.id === chef.id && empreinteFiche(seule.id, seule.contenu) === empreinteDeDepart(chef)
}

/** Choix du premier lancement : les agents choisis sont installés, chef compris ; les autres
 *  sont écartés comme un nouvel agent refusé. Une fiche déjà installée n'est pas réécrite.
 *  Lève une erreur en une phrase si l'équipe est déjà composée ou si un identifiant est inconnu. */
export function composition(
  departs: FicheBrute[],
  installees: string[],
  suivi: SuiviDepart,
  choisis: readonly string[]
): Installation {
  if (suivi.aComposer !== true) throw new Error("L'équipe est déjà composée.")
  const connus = new Set(departs.map((fiche) => fiche.id))
  const inconnu = choisis.find((id) => !connus.has(id))
  if (inconnu !== undefined) {
    throw new Error(`« ${inconnu} » n'est pas dans l'équipe de départ.`)
  }
  const retenus = new Set([...choisis, chefDeDepart(departs).id])
  const fiches: SuiviDepart['fiches'] = { ...suivi.fiches }
  const aEcrire: FicheBrute[] = []
  const ecartes = new Set(suivi.ecartes)
  for (const depart of departs) {
    // Une fiche déjà installée (ajoutée à la main entre-temps) reste : rien ne l'efface ici.
    if (!retenus.has(depart.id) && !installees.includes(depart.id)) {
      ecartes.add(depart.id)
      delete fiches[depart.id]
      continue
    }
    ecartes.delete(depart.id)
    if (installees.includes(depart.id)) continue
    aEcrire.push(depart)
    fiches[depart.id] = { origine: empreinteDeDepart(depart) }
  }
  return { aEcrire, suivi: { fiches, ecartes: [...ecartes] } }
}

function proposition(
  nature: MiseAJourFiche['nature'],
  depart: FicheBrute,
  actuelle: string | null
): MiseAJourFiche {
  const agent = lireFiche(`${depart.id}.md`, depart.contenu)
  return {
    nature,
    agentId: depart.id,
    nom: agent.nom,
    role: agent.role,
    actuelle,
    proposee: depart.contenu,
    difference: differenceLignes(actuelle ?? '', depart.contenu)
  }
}

/** Suivi après que l'utilisateur a accepté la version de départ d'un agent. */
export function suiviApresAcceptation(
  suivi: SuiviDepart,
  agentId: string,
  empreinteDepart: string
): SuiviDepart {
  return {
    fiches: { ...suivi.fiches, [agentId]: { origine: empreinteDepart } },
    ecartes: suivi.ecartes.filter((id) => id !== agentId),
    ...drapeau(suivi)
  }
}

/** Suivi après un refus : un nouvel agent est écarté pour de bon, une nouvelle version l'est
 *  jusqu'à la suivante. */
export function suiviApresRefus(
  suivi: SuiviDepart,
  nature: MiseAJourFiche['nature'],
  agentId: string,
  empreinteDepart: string
): SuiviDepart {
  if (nature === 'nouvel_agent') return suiviEcartant(suivi, agentId)
  return {
    fiches: {
      ...suivi.fiches,
      [agentId]: { ...suivi.fiches[agentId], refusee: empreinteDepart }
    },
    ecartes: [...suivi.ecartes],
    ...drapeau(suivi)
  }
}

/** Un agent de départ supprimé par l'utilisateur ne lui est pas reproposé. */
export function suiviEcartant(suivi: SuiviDepart, agentId: string): SuiviDepart {
  const fiches = { ...suivi.fiches }
  delete fiches[agentId]
  return {
    fiches,
    ecartes: suivi.ecartes.includes(agentId) ? [...suivi.ecartes] : [...suivi.ecartes, agentId],
    ...drapeau(suivi)
  }
}

function lignesDe(texte: string): string[] {
  if (texte === '') return []
  return texte.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
}

/** Au-delà, la différence n'est plus calculée finement : tout l'ancien retiré, tout le nouveau ajouté. */
const CELLULES_MAX = 4_000_000

/** Différence ligne à ligne, par la plus longue sous-suite commune. */
export function differenceLignes(avant: string, apres: string): LigneDifference[] {
  const a = lignesDe(avant)
  const b = lignesDe(apres)
  if (a.length * b.length > CELLULES_MAX) {
    return [
      ...a.map((texte): LigneDifference => ({ type: 'retiree', texte })),
      ...b.map((texte): LigneDifference => ({ type: 'ajoutee', texte }))
    ]
  }
  // longueurs[i][j] : plus longue sous-suite commune de a[i..] et b[j..].
  const longueurs = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      longueurs[i][j] =
        a[i] === b[j]
          ? longueurs[i + 1][j + 1] + 1
          : Math.max(longueurs[i + 1][j], longueurs[i][j + 1])
    }
  }
  const resultat: LigneDifference[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      resultat.push({ type: 'egale', texte: a[i] })
      i++
      j++
    } else if (longueurs[i + 1][j] >= longueurs[i][j + 1]) {
      resultat.push({ type: 'retiree', texte: a[i++] })
    } else {
      resultat.push({ type: 'ajoutee', texte: b[j++] })
    }
  }
  while (i < a.length) resultat.push({ type: 'retiree', texte: a[i++] })
  while (j < b.length) resultat.push({ type: 'ajoutee', texte: b[j++] })
  return resultat
}
