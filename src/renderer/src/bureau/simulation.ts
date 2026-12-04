// Ce que fait chaque personnage du bureau, d'après l'état réel de son agent : où il va, par
// quel chemin, et dans quelle posture. Fonction pure : le temps écoulé et le hasard sont passés
// en paramètres, rien ne dépend du canevas ni de l'horloge.
import type { ActiviteAgent } from '@shared/contrat'
import {
  HAUTEUR,
  LARGEUR,
  PLACE_PAR_ID,
  PLACES_ATTENTE,
  PLACES_DETENTE,
  PLACES_REUNION,
  PLACES_SORTIE,
  PLACES_VISITE,
  POSTES,
  coutCase,
  type Case,
  type Direction,
  type Place
} from './plan'
import { trouverChemin } from './trajet'

/** Vitesse de marche, en cases par seconde : celle de quelqu'un qui traverse un bureau. */
export const VITESSE = 2.4

/** Un agent libre reste à son poste entre deux sorties, de ce délai à son double. */
const PAUSE_ENTRE_SORTIES_MS = 30_000
/** Durée d'une sortie une fois sur place (café, fenêtre, visite), de ce délai à son double. */
const DUREE_SORTIE_MS = 7_000
/** Quand une sortie n'est pas possible tout de suite, nouvel essai après ce délai. */
const NOUVEL_ESSAI_MS = 5_000

export type Alea = () => number

interface Sortie {
  placeId: string
  /** Fin de la sortie, fixée à l'arrivée sur place. */
  finA: number | null
}

export interface Personnage {
  agentId: string
  /** Position en cases ; entière quand il est arrêté. */
  x: number
  y: number
  direction: Direction
  /** Cases qui restent à parcourir, la prochaine en premier. */
  chemin: Case[]
  /** Place visée ; `null` quand il n'en reste aucune de libre. */
  placeId: string | null
  /** Distance parcourue depuis son apparition : rythme l'animation des pas. */
  distance: number
  sortie: Sortie | null
  prochaineSortieA: number
  apparuA: number
}

export interface Monde {
  /** Temps écoulé depuis la création du monde, en millisecondes. */
  temps: number
  personnages: Personnage[]
}

export interface EntreeSimulation {
  /** Identifiants des agents, dans l'ordre de l'équipe : il fixe le poste de chacun. */
  equipe: readonly string[]
  /** Activité de chaque agent ; absent = libre. */
  activites: Readonly<Record<string, ActiviteAgent>>
  /** Préférence « réduire les animations » : chacun est posé directement à sa place. */
  mouvementReduit: boolean
}

export function creerMonde(): Monde {
  return { temps: 0, personnages: [] }
}

export function activiteDe(entree: EntreeSimulation, agentId: string): ActiviteAgent {
  return entree.activites[agentId] ?? 'libre'
}

export function placeDe(p: Personnage): Place | null {
  return p.placeId === null ? null : (PLACE_PAR_ID.get(p.placeId) ?? null)
}

/** Arrivé à sa place et immobile. */
export function estArrive(p: Personnage): boolean {
  const place = placeDe(p)
  return place !== null && p.chemin.length === 0 && p.x === place.x && p.y === place.y
}

export type Posture = 'marche' | 'assis' | 'debout'

export function postureDe(p: Personnage): Posture {
  if (p.chemin.length > 0) return 'marche'
  const place = placeDe(p)
  return place !== null && estArrive(p) ? place.posture : 'debout'
}

/** Fait avancer le monde de `dtMs` millisecondes. Rend un nouveau monde. */
export function avancer(monde: Monde, entree: EntreeSimulation, dtMs: number, alea: Alea): Monde {
  const temps = monde.temps + dtMs
  const anciens = new Map(monde.personnages.map((p) => [p.agentId, p]))
  const nouveaux = new Set<string>()
  const personnages = entree.equipe.map((id): Personnage => {
    const ancien = anciens.get(id)
    if (ancien) return { ...ancien }
    nouveaux.add(id)
    return {
      agentId: id,
      x: 0,
      y: 0,
      direction: 'bas',
      chemin: [],
      placeId: null,
      distance: 0,
      sortie: null,
      prochaineSortieA: temps + PAUSE_ENTRE_SORTIES_MS * 0.15 + alea() * PAUSE_ENTRE_SORTIES_MS,
      apparuA: temps
    }
  })
  const rang = new Map(entree.equipe.map((id, i) => [id, i]))
  const posteDe = (p: Personnage): Place | null => POSTES[rang.get(p.agentId) ?? -1] ?? null
  const auPoste = (p: Personnage): boolean => {
    const poste = posteDe(p)
    return poste !== null && p.placeId === poste.id && estArrive(p)
  }

  // 1. Les sorties qui se terminent, ou qui n'ont plus lieu d'être.
  for (const p of personnages) {
    if (!p.sortie) continue
    const sortie = p.sortie
    const finie = sortie.finA !== null && temps >= sortie.finA
    const plusLibre = activiteDe(entree, p.agentId) !== 'libre'
    if (finie || plusLibre || !visiteToujoursPossible(sortie, entree, personnages, auPoste)) {
      p.sortie = null
      p.prochaineSortieA = temps + PAUSE_ENTRE_SORTIES_MS * (1 + alea())
    }
  }

  // 2. Les places imposées par l'activité. Chacune n'a qu'un occupant : celui qui l'a déjà la
  //    garde, les autres prennent la première libre, dans l'ordre de l'équipe.
  const reservees = new Map<string, string>()
  const cibles = new Map<string, Place | null>()
  const demandes: { p: Personnage; reserves: readonly (readonly Place[])[] }[] = []
  for (const p of personnages) {
    const activite = activiteDe(entree, p.agentId)
    const poste = posteDe(p)
    if (activite === 'attend_accord')
      demandes.push({ p, reserves: [PLACES_ATTENTE, PLACES_DETENTE] })
    else if (activite === 'en_reunion')
      demandes.push({ p, reserves: [PLACES_REUNION, PLACES_DETENTE] })
    else if (poste === null) demandes.push({ p, reserves: [PLACES_DETENTE] })
    else if (!p.sortie) {
      cibles.set(p.agentId, poste)
      reservees.set(poste.id, p.agentId)
    }
  }
  const demandesRestantes = demandes.filter(({ p, reserves }) => {
    const garde = reserves[0].find((pl) => pl.id === p.placeId && !reservees.has(pl.id))
    if (!garde) return true
    cibles.set(p.agentId, garde)
    reservees.set(garde.id, p.agentId)
    return false
  })
  for (const { p, reserves } of demandesRestantes) {
    const libre = (pl: Place): boolean => !reservees.has(pl.id)
    let choisie: Place | null = null
    for (const reserve of reserves) {
      choisie =
        reserve.find((pl) => pl.id === p.placeId && libre(pl)) ?? reserve.find(libre) ?? null
      if (choisie) break
    }
    cibles.set(p.agentId, choisie)
    if (choisie) reservees.set(choisie.id, p.agentId)
  }

  // 3. Les sorties en cours gardent leur place si personne d'autre n'en a besoin.
  for (const p of personnages) {
    if (!p.sortie) continue
    const place = PLACE_PAR_ID.get(p.sortie.placeId)
    if (place && !reservees.has(place.id)) {
      cibles.set(p.agentId, place)
      reservees.set(place.id, p.agentId)
      continue
    }
    p.sortie = null
    p.prochaineSortieA = temps + NOUVEL_ESSAI_MS
    const poste = posteDe(p)
    cibles.set(p.agentId, poste)
    if (poste) reservees.set(poste.id, p.agentId)
  }

  // 4. Un agent libre, assis à son poste depuis un moment, va parfois se dégourdir les jambes ;
  //    jamais plus de deux ou trois à la fois, pour que le bureau ne s'agite pas.
  const libresAvecPoste = personnages.filter(
    (p) => activiteDe(entree, p.agentId) === 'libre' && posteDe(p) !== null
  )
  const maximum = Math.min(3, Math.max(1, Math.floor(libresAvecPoste.length / 2)))
  let enSortie = libresAvecPoste.filter((p) => p.sortie).length
  for (const p of libresAvecPoste) {
    if (p.sortie || temps < p.prochaineSortieA || !auPoste(p)) continue
    const possibles = [
      ...PLACES_SORTIE.filter((pl) => !reservees.has(pl.id)),
      ...PLACES_VISITE.filter((pl) => {
        const collegue = personnages.find((c) => posteDe(c)?.poste === pl.poste)
        return (
          collegue !== undefined &&
          collegue !== p &&
          !reservees.has(pl.id) &&
          activiteDe(entree, collegue.agentId) === 'libre' &&
          auPoste(collegue)
        )
      })
    ]
    if (enSortie >= maximum || possibles.length === 0) {
      p.prochaineSortieA = temps + NOUVEL_ESSAI_MS * (1 + alea())
      continue
    }
    const choisie = possibles[Math.min(possibles.length - 1, Math.floor(alea() * possibles.length))]
    const poste = posteDe(p)
    if (poste) reservees.delete(poste.id)
    reservees.set(choisie.id, p.agentId)
    cibles.set(p.agentId, choisie)
    p.sortie = { placeId: choisie.id, finA: null }
    enSortie++
  }

  // 5. Chacun se dirige vers sa place, et avance.
  for (const p of personnages) {
    const cible = cibles.get(p.agentId) ?? null
    if (nouveaux.has(p.agentId)) {
      const depart = cible ?? PLACES_DETENTE[0]
      p.x = depart.x
      p.y = depart.y
      p.direction = depart.direction
    }
    if ((cible?.id ?? null) !== p.placeId) {
      p.placeId = cible?.id ?? null
      p.chemin = cible ? (cheminVers(p, cible) ?? []) : []
    }
    if (cible && entree.mouvementReduit) {
      p.x = cible.x
      p.y = cible.y
      p.chemin = []
    }
    marcher(p, dtMs)
    if (cible && estArrive(p)) {
      p.direction = cible.direction
      if (p.sortie && p.sortie.finA === null) {
        const facteur = cible.genre === 'fenetre' || cible.genre === 'detente' ? 1.6 : 1
        p.sortie = { ...p.sortie, finA: temps + DUREE_SORTIE_MS * facteur * (1 + alea()) }
      }
    }
  }

  return { temps, personnages }
}

/** Une visite cesse quand le collègue visité n'est plus libre à son poste. */
function visiteToujoursPossible(
  sortie: Sortie,
  entree: EntreeSimulation,
  personnages: readonly Personnage[],
  auPoste: (p: Personnage) => boolean
): boolean {
  const place = PLACE_PAR_ID.get(sortie.placeId)
  if (!place || place.genre !== 'visite') return true
  const collegue = personnages.find((c) => entree.equipe.indexOf(c.agentId) === place.poste)
  return (
    collegue !== undefined && activiteDe(entree, collegue.agentId) === 'libre' && auPoste(collegue)
  )
}

/** Chemin vers la place ; en pleine marche, il part de la case où le personnage se rendait,
 *  pour qu'un changement de destination ne le fasse ni sauter ni couper en diagonale. */
function cheminVers(p: Personnage, cible: Place): Case[] | null {
  const enRoute = p.chemin[0]
  const depart = enRoute ?? { x: Math.round(p.x), y: Math.round(p.y) }
  const suite = trouverChemin(depart, cible, coutCase, LARGEUR, HAUTEUR)
  if (suite === null) return null
  return enRoute ? [enRoute, ...suite] : suite
}

function marcher(p: Personnage, dtMs: number): void {
  let reste = (VITESSE * dtMs) / 1000
  while (reste > 0 && p.chemin.length > 0) {
    const suivante = p.chemin[0]
    const dx = suivante.x - p.x
    const dy = suivante.y - p.y
    if (dx !== 0) {
      const pas = Math.min(reste, Math.abs(dx))
      p.x += Math.sign(dx) * pas
      p.direction = dx > 0 ? 'droite' : 'gauche'
      reste -= pas
      p.distance += pas
    } else if (dy !== 0) {
      const pas = Math.min(reste, Math.abs(dy))
      p.y += Math.sign(dy) * pas
      p.direction = dy > 0 ? 'bas' : 'haut'
      reste -= pas
      p.distance += pas
    }
    if (Math.abs(suivante.x - p.x) < 1e-9 && Math.abs(suivante.y - p.y) < 1e-9) {
      p.x = suivante.x
      p.y = suivante.y
      p.chemin = p.chemin.slice(1)
    }
  }
}

/** En réunion, la parole tourne : rend l'agent qui parle en ce moment, ou `null` (silence
 *  entre deux répliques, ou moins de deux personnes assises). */
export function orateurEnReunion(monde: Monde, entree: EntreeSimulation): string | null {
  const presents = monde.personnages.filter(
    (p) =>
      activiteDe(entree, p.agentId) === 'en_reunion' &&
      estArrive(p) &&
      placeDe(p)?.genre.startsWith('reunion')
  )
  if (presents.length < 2) return null
  const REPLIQUE_MS = 2600
  const tour = Math.floor(monde.temps / REPLIQUE_MS)
  if (monde.temps % REPLIQUE_MS > REPLIQUE_MS * 0.8) return null
  return presents[tour % presents.length].agentId
}
