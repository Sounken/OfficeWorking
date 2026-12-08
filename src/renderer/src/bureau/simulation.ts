// Ce que fait chaque personnage du bureau, d'après l'état réel de son agent : où il va, par
// quel chemin, et dans quelle posture. Fonction pure : le temps écoulé et le hasard sont passés
// en paramètres, rien ne dépend du canevas ni de l'horloge.
import type { ActiviteAgent } from '@shared/contrat'
import {
  HAUTEUR,
  LARGEUR,
  PLACE_PAR_ID,
  PLACE_VISITE_PATRON,
  PLACES_ATTENTE,
  PLACES_DETENTE,
  PLACES_REUNION,
  PLACES_SORTIE,
  PLACES_VISITE,
  POSTES,
  REPARTITION_DES_POSTES,
  coutCase,
  type Case,
  type Direction,
  type Place
} from './plan'
import { attribuerPostes, type MembreEquipe } from './attribution'
import { memoireVide, retenir, type Memoire, type Metier } from './grammaire'
import { scene } from './repliques'
import { trouverChemin } from './trajet'
import { metierDe } from './vocabulaire'

/** Vitesse de marche, en cases par seconde : celle de quelqu'un qui traverse un bureau. */
export const VITESSE = 2.4

/** Un agent libre reste à son poste entre deux sorties, de ce délai à son double. */
const PAUSE_ENTRE_SORTIES_MS = 30_000
/** Durée d'une sortie une fois sur place (café, fenêtre, visite), de ce délai à son double. */
const DUREE_SORTIE_MS = 7_000
/** Quand une sortie n'est pas possible tout de suite, nouvel essai après ce délai. */
const NOUVEL_ESSAI_MS = 5_000

/** Durée d'une phrase à l'écran : un socle, plus le temps de la lire, jusqu'à un plafond. */
const PAROLE_SOCLE_MS = 2_200
const PAROLE_PAR_CARACTERE_MS = 45
const PAROLE_MAXIMUM_MS = 6_000
/** Silence avant une phrase, et entre une phrase et sa réponse. */
const SILENCE_MS = 500
/** Celui qui vient parler à un collègue absent de son poste l'attend ce délai, puis parle. */
const ATTENTE_DU_COLLEGUE_MS = 3_000
/** Part des pauses où l'on lâche une petite phrase : le bureau ne bavarde pas sans arrêt. */
const PART_DES_PAUSES_BAVARDES = 0.6
/** Heure supposée quand l'appelant n'en donne pas : le matin. */
const HEURE_PAR_DEFAUT = 10
/** Un voisin répond s'il se tient à cette distance au plus, en cases. */
const PORTEE_DE_VOIX = 3

export type Alea = () => number

/** Celui qu'un agent va voir : un collègue, à son poste, qui lui répond ; ou l'utilisateur, à
 *  son bureau, qui ne parle pas dans le bureau : il écrit dans les fils. */
export type Destinataire = { agentId: string; reponse: string } | 'utilisateur'

/** Ce qu'un agent va dire à quelqu'un, chez lui : une tâche confiée, une question, un travail
 *  rendu, un message de l'utilisateur bien reçu. */
export interface Echange {
  id: string
  /** Celui qui se déplace et parle. */
  de: string
  vers: Destinataire
  texte: string
  /** Les gabarits dont viennent le texte et la réponse : le bureau les retient pour ne pas les
   *  rejouer tout de suite en pause. */
  cles?: readonly string[]
}

/** L'agent qu'on va voir, ou `null` quand c'est l'utilisateur. */
function collegueVise(echange: Echange): string | null {
  return echange.vers === 'utilisateur' ? null : echange.vers.agentId
}

interface Sortie {
  placeId: string
  /** Fin de la sortie, fixée à l'arrivée sur place. */
  finA: number | null
  /** Sortie pour parler à un collègue : elle a lieu même si l'agent travaille. */
  echange?: Echange
  /** Arrivée sur place, quand il faut y attendre le collègue. */
  arriveA?: number
}

/** Phrase affichée au-dessus d'un personnage, de `debut` à `fin`. */
export interface Parole {
  agentId: string
  texte: string
  debut: number
  fin: number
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
  /** Phrases en cours ou à venir ; une seule par personnage. */
  paroles: Parole[]
  /** Échanges déjà lancés ou écartés : chacun n'a lieu qu'une fois. */
  echangesPris: string[]
  /** Les phrases jouées récemment : rien d'écrit sur disque, elle vit avec le monde. */
  memoire: Memoire
}

export interface EntreeSimulation {
  /** Les agents, dans l'ordre de l'équipe : avec leur prénom, il fixe le poste de chacun. */
  equipe: readonly MembreEquipe[]
  /** Activité de chaque agent ; absent = libre. */
  activites: Readonly<Record<string, ActiviteAgent>>
  /** Préférence « réduire les animations » : chacun est posé directement à sa place. */
  mouvementReduit: boolean
  /** Ce que les agents ont à se dire. Un échange retiré de la liste est oublié. */
  echanges?: readonly Echange[]
  /** L'heure de la journée (0 à 23,99), qui donne le moment dit dans les phrases ; le matin si
   *  absente. */
  heure?: number
}

export function creerMonde(): Monde {
  return { temps: 0, personnages: [], paroles: [], echangesPris: [], memoire: memoireVide() }
}

/** Ce que dit le personnage en ce moment, ou `null`. */
export function paroleDe(monde: Monde, agentId: string): string | null {
  const parole = monde.paroles.find(
    (q) => q.agentId === agentId && q.debut <= monde.temps && monde.temps < q.fin
  )
  return parole?.texte ?? null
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
  const personnages = entree.equipe.map(({ id }): Personnage => {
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
  const attribution = attribuerPostes(entree.equipe, REPARTITION_DES_POSTES)
  const posteDe = (p: Personnage): Place | null => POSTES[attribution.get(p.agentId) ?? -1] ?? null
  const auPoste = (p: Personnage): boolean => {
    const poste = posteDe(p)
    return poste !== null && p.placeId === poste.id && estArrive(p)
  }
  // Le collègue d'une place de visite est celui à qui ce poste est attribué.
  const collegueDeLaVisite = (visite: Place): Personnage | undefined =>
    personnages.find((c) => posteDe(c)?.poste === visite.poste)
  const disponiblePourUneVisite = (c: Personnage | undefined): c is Personnage =>
    c !== undefined && activiteDe(entree, c.agentId) === 'libre' && auPoste(c)
  /** Une demande d'accord ou une réunion passe avant tout : on ne s'en éloigne pas. */
  const retenuAilleurs = (p: Personnage): boolean => {
    const activite = activiteDe(entree, p.agentId)
    return activite === 'attend_accord' || activite === 'en_reunion'
  }

  let paroles = monde.paroles.filter((q) => q.fin > temps)
  let memoire = monde.memoire
  /** Fait dire la phrase au personnage à partir de `debut` ; rend l'instant où elle s'efface.
   *  Ses phrases déjà prévues pour plus tôt restent : une scène en programme plusieurs. */
  const dire = (agentId: string, texte: string, debut: number): number => {
    const duree = Math.min(
      PAROLE_MAXIMUM_MS,
      PAROLE_SOCLE_MS + texte.length * PAROLE_PAR_CARACTERE_MS
    )
    paroles = [
      ...paroles.filter((q) => q.agentId !== agentId || q.fin <= debut),
      { agentId, texte, debut, fin: debut + duree }
    ]
    return debut + duree
  }

  // 0. Ce que les agents ont à se dire : celui qui parle part voir l'autre à son poste, ou
  //    l'utilisateur à son bureau, même s'il travaille. Un échange à la fois par agent ; les
  //    suivants attendent leur tour.
  const echanges = entree.echanges ?? []
  const echangesConnus = new Set(echanges.map((e) => e.id))
  const pris = new Set(monde.echangesPris.filter((id) => echangesConnus.has(id)))
  const parAgent = new Map(personnages.map((p) => [p.agentId, p]))
  for (const echange of echanges) {
    if (pris.has(echange.id)) continue
    const de = parAgent.get(echange.de)
    const idCollegue = collegueVise(echange)
    const collegue = idCollegue === null ? null : parAgent.get(idCollegue)
    const posteDuCollegue = collegue ? posteDe(collegue) : null
    const visite =
      idCollegue === null
        ? PLACE_VISITE_PATRON
        : PLACES_VISITE.find((pl) => pl.poste === posteDuCollegue?.poste)
    const collegueIntrouvable =
      idCollegue !== null && (!collegue || collegue === de || !posteDuCollegue)
    if (!de || collegueIntrouvable || !visite || !posteDe(de) || retenuAilleurs(de)) {
      pris.add(echange.id)
      continue
    }
    if (de.sortie?.echange) continue
    pris.add(echange.id)
    de.sortie = { placeId: visite.id, finA: null, echange }
    // Le collègue parti se dégourdir les jambes revient à son poste.
    if (collegue?.sortie && !collegue.sortie.echange) {
      collegue.sortie = null
      collegue.prochaineSortieA = temps + PAUSE_ENTRE_SORTIES_MS * (1 + alea())
    }
  }
  const attendus = new Set(
    personnages.flatMap((p) => {
      const vise = p.sortie?.echange ? collegueVise(p.sortie.echange) : null
      return vise === null ? [] : [vise]
    })
  )

  // 1. Les sorties qui se terminent, ou qui n'ont plus lieu d'être.
  for (const p of personnages) {
    if (!p.sortie) continue
    const sortie = p.sortie
    const finie = sortie.finA !== null && temps >= sortie.finA
    if (sortie.echange) {
      if (finie || retenuAilleurs(p)) {
        p.sortie = null
        p.prochaineSortieA = temps + PAUSE_ENTRE_SORTIES_MS * (1 + alea())
      }
      continue
    }
    const plusLibre = activiteDe(entree, p.agentId) !== 'libre'
    // Une visite cesse quand le collègue visité n'est plus libre à son poste.
    const visite = PLACE_PAR_ID.get(sortie.placeId)
    const visiteSansObjet =
      visite?.genre === 'visite' && !disponiblePourUneVisite(collegueDeLaVisite(visite))
    if (finie || plusLibre || visiteSansObjet) {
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

  // 3. Les sorties en cours gardent leur place si personne d'autre n'en a besoin. Celui qui
  //    vient parler à un collègue passe avant celui qui se promène ; si la place est déjà prise
  //    par un autre échange, le sien attend son tour.
  const sortis = personnages.filter((p) => p.sortie)
  sortis.sort((a, b) => Number(Boolean(b.sortie?.echange)) - Number(Boolean(a.sortie?.echange)))
  for (const p of sortis) {
    if (!p.sortie) continue
    const place = PLACE_PAR_ID.get(p.sortie.placeId)
    if (place && !reservees.has(place.id)) {
      cibles.set(p.agentId, place)
      reservees.set(place.id, p.agentId)
      continue
    }
    if (p.sortie.echange) pris.delete(p.sortie.echange.id)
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
    // Un collègue vient lui parler : il l'attend à son poste.
    if (attendus.has(p.agentId)) continue
    const possibles = [
      ...PLACES_SORTIE.filter((pl) => !reservees.has(pl.id)),
      ...PLACES_VISITE.filter((pl) => {
        const collegue = collegueDeLaVisite(pl)
        return collegue !== p && !reservees.has(pl.id) && disponiblePourUneVisite(collegue)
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
    if (!cible || !estArrive(p)) continue
    p.direction = cible.direction
    if (!p.sortie || p.sortie.finA !== null) continue
    const echange = p.sortie.echange
    if (echange) {
      // Il parle quand le collègue est à son poste, ou après l'avoir attendu un moment.
      // L'utilisateur, lui, est toujours à son bureau, et ne répond pas dans le bureau.
      const arriveA = p.sortie.arriveA ?? temps
      const vers = echange.vers
      const collegue = vers === 'utilisateur' ? undefined : parAgent.get(vers.agentId)
      const present = vers === 'utilisateur' || (collegue !== undefined && auPoste(collegue))
      if (!present && temps - arriveA < ATTENTE_DU_COLLEGUE_MS) {
        p.sortie = { ...p.sortie, arriveA }
        continue
      }
      let fin = dire(p.agentId, echange.texte, temps)
      if (vers !== 'utilisateur' && present) {
        fin = dire(vers.agentId, vers.reponse, fin + SILENCE_MS)
      }
      for (const cle of echange.cles ?? []) memoire = retenir(memoire, p.agentId, cle)
      p.sortie = { ...p.sortie, arriveA, finA: fin + SILENCE_MS }
      continue
    }
    const facteur = cible.genre === 'fenetre' || cible.genre === 'detente' ? 1.6 : 1
    let finA = temps + DUREE_SORTIE_MS * facteur * (1 + alea())
    // Une petite scène en arrivant, parfois : le collègue visité ou un voisin lui répond, et la
    // conversation dure de deux à quatre répliques. Seul, on ne lâche qu'une remarque.
    if (alea() < PART_DES_PAUSES_BAVARDES) {
      const voisin =
        cible.genre === 'visite' ? collegueDeLaVisite(cible) : voisinDe(p, personnages, entree)
      const participant = (q: Personnage): { id: string; prenom: string; metier: Metier } => {
        const membre = entree.equipe.find((m) => m.id === q.agentId)
        return {
          id: q.agentId,
          prenom: membre?.prenom ?? '',
          metier: metierDe(membre?.role, membre?.prenom ?? '')
        }
      }
      const jouee = scene(
        {
          lieu: cible.genre,
          a: participant(p),
          b: voisin ? participant(voisin) : null,
          heure: entree.heure ?? HEURE_PAR_DEFAUT
        },
        memoire,
        alea
      )
      memoire = jouee.memoire
      let debut = temps + SILENCE_MS
      let fin = temps
      for (const replique of jouee.repliques) {
        const parleur = replique.locuteur === 0 ? p : voisin
        if (!parleur) continue
        fin = dire(parleur.agentId, replique.texte, debut)
        debut = fin + SILENCE_MS
      }
      finA = Math.max(finA, fin + SILENCE_MS)
    }
    p.sortie = { ...p.sortie, finA }
  }

  return { temps, personnages, paroles, echangesPris: [...pris], memoire }
}

/** Le collègue libre et immobile le plus proche, à portée de voix. */
function voisinDe(
  p: Personnage,
  personnages: readonly Personnage[],
  entree: EntreeSimulation
): Personnage | undefined {
  const ecart = (q: Personnage): number => Math.abs(q.x - p.x) + Math.abs(q.y - p.y)
  return personnages
    .filter(
      (q) =>
        q !== p &&
        q.chemin.length === 0 &&
        activiteDe(entree, q.agentId) === 'libre' &&
        ecart(q) <= PORTEE_DE_VOIX
    )
    .sort((a, b) => ecart(a) - ecart(b))[0]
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
