// Ce que fait chaque personnage du bureau, d'après l'état réel de son agent : où il va, par
// quel chemin, et dans quelle posture. Un agent occupé reste lisible comme occupé (à son poste,
// en réunion, ou à faire les cent pas en attendant un accord) ; un agent libre vit sa vie, au gré
// de ses envies, de ses affinités et de l'heure (`vie.ts`). Fonction pure : le temps écoulé,
// l'heure et le hasard sont passés en paramètres, rien ne dépend du canevas ni de l'horloge.
import type { ActiviteAgent } from '@shared/contrat'
import {
  HAUTEUR,
  LARGEUR,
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
  type GenrePlace,
  type Place
} from './plan'
import { attribuerPostes, type MembreEquipe } from './attribution'
import { memoireVide, retenir, type Faits, type Memoire, type Participant } from './grammaire'
import { scene, sceneGroupe } from './repliques'
import { trouverChemin } from './trajet'
import {
  CENT_PAS,
  ESPACEMENT_DU_SOIR,
  PLACES_ASCENSEUR,
  PLACES_AUTOUR,
  PLACES_CUISINE,
  TOUTES_LES_PLACES,
  affinite,
  apaiser,
  apresDejeuner,
  estArriveAuBureau,
  estLeSoir,
  estMidi,
  fairePasserLeTemps,
  heureDuDejeuner,
  jaugesInitiales,
  jaugesRessenties,
  plafondDesPauses,
  type Jauges
} from './vie'
import { metierDe } from './vocabulaire'

/** Vitesse de marche, en cases par seconde : celle de quelqu'un qui traverse un bureau. */
export const VITESSE = 2.4

/** Un agent libre reste à son poste entre deux sorties, de ce délai à son double. */
const PAUSE_ENTRE_SORTIES_MS = 30_000
/** Durée d'une sortie une fois sur place (café, fenêtre, visite), de ce délai à son double. */
const DUREE_SORTIE_MS = 7_000
/** Quand une sortie n'est pas possible tout de suite, nouvel essai après ce délai. */
const NOUVEL_ESSAI_MS = 5_000
/** Une sortie dont on n'a pas atteint la place après ce délai est abandonnée : le retour au
 *  poste est garanti, même si un chemin manque. */
const ABANDON_MS = 60_000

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
/** Qui fait les cent pas s'arrête ce temps à chaque bout. */
const ARRET_CENT_PAS_MS = 2_500
/** Les premiers arrivés d'un attroupement attendent les autres ce délai au plus. */
const ATTENTE_ATTROUPEMENT_MS = 8_000
/** À table, une conversation de temps en temps, de ce délai à son double. */
const ENTRE_DEUX_CONVERSATIONS_MS = 25_000
/** En réunion, le premier prend la parole après ce délai. */
const DEBUT_DE_REUNION_MS = 1_500
/** La phrase de fin de réunion se dit dans le couloir, ce délai après en être sorti. */
const SORTIE_DE_REUNION_MS = 1_800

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

/** Une réunion en cours : les agents d'un même salon. */
export interface Reunion {
  id: string
  participants: readonly string[]
}

/** L'agent qu'on va voir, ou `null` quand c'est l'utilisateur. */
function collegueVise(echange: Echange): string | null {
  return echange.vers === 'utilisateur' ? null : echange.vers.agentId
}

/** Pourquoi un agent a quitté son poste. */
export type Motif = 'echange' | 'pause' | 'attroupement' | 'dejeuner'

export interface Sortie {
  motif: Motif
  placeId: string
  /** Fin de la sortie, fixée à l'arrivée sur place. */
  finA: number | null
  /** Départ du poste : une sortie qui n'arrive pas est abandonnée. */
  partiA: number
  /** Sortie pour parler à un collègue : elle a lieu même si l'agent travaille. */
  echange?: Echange
  /** Arrivée sur place, quand il faut y attendre le collègue ou le groupe. */
  arriveA?: number
  /** Attroupement : ceux qui en font partie, celui qui l'a lancé en premier. */
  groupe?: readonly string[]
  /** Il a bavardé : l'envie de parler retombe. */
  aBavarde?: boolean
  /** Déjeuner : prochaine conversation à table. */
  prochaineSceneA?: number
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
  /** Place visée ; `null` quand il n'en reste aucune de libre, ou qu'il n'est pas encore arrivé. */
  placeId: string | null
  /** Distance parcourue depuis son apparition : rythme l'animation des pas. */
  distance: number
  sortie: Sortie | null
  prochaineSortieA: number
  apparuA: number
  /** Ses envies du moment. */
  jauges: Jauges
  /** Au bureau : faux quand, libre, il n'est pas encore arrivé le matin (il n'est pas dessiné).
   *  Une fois là, il le reste tant que l'application est ouverte. */
  present: boolean
  /** Son activité à l'image précédente : on voit qui sort d'une réunion. */
  activite: ActiviteAgent
  /** La réunion à plusieurs où il était. */
  reunion: string | null
  /** En attente d'accord : le bout du trajet visé, et quand il repart vers l'autre. */
  centPas: { bout: 0 | 1; repartA: number | null }
}

/** Où en est une réunion : à qui le tour de parler, et quand. */
export interface EtatReunion {
  prochaineA: number
  tour: number
  /** La phrase de sortie a été dite : une seule par réunion. */
  phraseDeSortie: boolean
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
  /** Les réunions à plusieurs en cours, par identifiant. */
  reunions: Record<string, EtatReunion>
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
  /** L'heure de la journée (0 à 23,99, minutes en décimales) : elle règle les rituels (arrivée
   *  du matin, café, déjeuner, coup de mou, soirée plus calme) et le moment dit dans les
   *  phrases. Le matin si absente. */
  heure?: number
  /** Les réunions en cours, par salon. Absentes : tous les agents en réunion sont ensemble. */
  reunions?: readonly Reunion[]
  /** Missions livrées ou échouées depuis moins de 20 minutes (`faitsDesMissions`) : les
   *  échanges qui les citent ne sortent que si elles sont là. Qui est occupé ou attend un accord
   *  se lit dans `activites`. */
  faits?: Pick<Faits, 'livrees' | 'echecs'>
}

export function creerMonde(): Monde {
  return {
    temps: 0,
    personnages: [],
    paroles: [],
    echangesPris: [],
    memoire: memoireVide(),
    reunions: {}
  }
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
  return p.placeId === null ? null : (TOUTES_LES_PLACES.get(p.placeId) ?? null)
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

/** Un agent libre dont la sortie compte dans le plafond des pauses. */
export function estEnPause(p: Personnage): boolean {
  return p.sortie?.motif === 'pause' || p.sortie?.motif === 'attroupement'
}

const ecart = (a: Case, b: Case): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)

/** Tirage pondéré ; `null` si rien n'a de poids. */
function tirerPondere<T>(choix: readonly { valeur: T; poids: number }[], alea: Alea): T | null {
  const total = choix.reduce((s, c) => s + c.poids, 0)
  if (total <= 0) return null
  let t = alea() * total
  for (const c of choix) {
    if (t < c.poids) return c.valeur
    t -= c.poids
  }
  return choix[choix.length - 1]?.valeur ?? null
}

/** Fait avancer le monde de `dtMs` millisecondes. Rend un nouveau monde. */
export function avancer(monde: Monde, entree: EntreeSimulation, dtMs: number, alea: Alea): Monde {
  const temps = monde.temps + dtMs
  const heure = entree.heure ?? HEURE_PAR_DEFAUT
  const soir = estLeSoir(heure)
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
      apparuA: temps,
      jauges: jaugesInitiales(id),
      present: activiteDe(entree, id) !== 'libre' || estArriveAuBureau(id, heure),
      activite: activiteDe(entree, id),
      reunion: null,
      centPas: { bout: 0, repartA: null }
    }
  })
  const attribution = attribuerPostes(entree.equipe, REPARTITION_DES_POSTES)
  const posteDe = (p: Personnage): Place | null => POSTES[attribution.get(p.agentId) ?? -1] ?? null
  const auPoste = (p: Personnage): boolean => {
    const poste = posteDe(p)
    return poste !== null && p.placeId === poste.id && estArrive(p)
  }
  const libre = (p: Personnage): boolean => activiteDe(entree, p.agentId) === 'libre'
  // Le collègue d'une place de visite est celui à qui ce poste est attribué.
  const collegueDeLaVisite = (visite: Place): Personnage | undefined =>
    personnages.find((c) => posteDe(c)?.poste === visite.poste)
  const disponiblePourUneVisite = (c: Personnage | undefined): c is Personnage =>
    c !== undefined && c.present && libre(c) && auPoste(c)
  /** Une demande d'accord ou une réunion passe avant tout : on ne s'en éloigne pas. */
  const retenuAilleurs = (p: Personnage): boolean => {
    const activite = activiteDe(entree, p.agentId)
    return activite === 'attend_accord' || activite === 'en_reunion'
  }
  const participant = (q: Personnage): Participant => {
    const membre = entree.equipe.find((m) => m.id === q.agentId)
    return {
      id: q.agentId,
      prenom: membre?.prenom ?? '',
      // Une figure que le vocabulaire ne connaît pas encore (Darryl) parle en général.
      metier: metierDe(membre?.role, membre?.prenom ?? '') ?? 'general'
    }
  }
  /** Fait entrer par l'ascenseur un agent qui arrive. */
  const faireRevenir = (p: Personnage): void => {
    if (p.present) return
    const porte = PLACES_ASCENSEUR[0]
    p.present = true
    p.x = porte.x
    p.y = porte.y
    p.chemin = []
    p.placeId = null
    p.sortie = null
    p.apparuA = temps
    p.prochaineSortieA = temps + PAUSE_ENTRE_SORTIES_MS
  }
  /** Fin d'une sortie : ce qu'elle a apaisé, et le délai avant la suivante, plus court quand
   *  une envie presse. */
  const terminerSortie = (p: Personnage, delai?: number): void => {
    const sortie = p.sortie
    if (!sortie) return
    if (sortie.motif === 'dejeuner') p.jauges = apresDejeuner(p.jauges)
    else if (sortie.motif !== 'echange' && sortie.finA !== null) {
      p.jauges = apaiser(
        p.jauges,
        TOUTES_LES_PLACES.get(sortie.placeId)?.genre,
        sortie.aBavarde === true
      )
    }
    p.sortie = null
    const envie = jaugesRessenties(p.jauges, heure)
    const presse = Math.max(envie.cafe, envie.bavarder, envie.fatigue)
    const espacement = soir ? ESPACEMENT_DU_SOIR : 1
    p.prochaineSortieA =
      temps + (delai ?? PAUSE_ENTRE_SORTIES_MS * espacement * (1 + alea()) * (1.3 - 0.6 * presse))
  }

  // Ce qui est vrai à cet instant, seul sujet des échanges à fait réel.
  const faits: Faits = {
    livrees: entree.faits?.livrees,
    echecs: entree.faits?.echecs,
    occupes: entree.equipe.filter((m) => activiteDe(entree, m.id) !== 'libre').map((m) => m.id),
    attentes: entree.equipe
      .filter((m) => activiteDe(entree, m.id) === 'attend_accord')
      .map((m) => ({ agentId: m.id, prenom: m.prenom }))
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
  const parleOuVaParler = (agentId: string): boolean => paroles.some((q) => q.agentId === agentId)
  /** Joue une scène entre `a` et `b` (seul si `b` est absent) à partir de `debut` ; rend
   *  l'instant où la dernière réplique s'efface. */
  const jouer = (
    lieu: GenrePlace,
    a: Personnage,
    b: Personnage | undefined,
    debut: number
  ): number => {
    const jouee = scene(
      { lieu, a: participant(a), b: b ? participant(b) : null, heure, faits },
      memoire,
      alea
    )
    memoire = jouee.memoire
    let instant = debut
    let fin = debut
    for (const replique of jouee.repliques) {
      const parleur = replique.locuteur === 0 ? a : b
      if (!parleur) continue
      fin = dire(parleur.agentId, replique.texte, instant)
      instant = fin + SILENCE_MS
    }
    return fin
  }
  /** Joue une scène à plusieurs : à trois ou quatre, une scène de groupe écrite ; à deux, une
   *  scène à deux. Rend l'instant où la dernière réplique s'efface. */
  const jouerEnGroupe = (
    lieu: GenrePlace,
    membres: readonly Personnage[],
    debut: number
  ): number => {
    if (membres.length < 3) return jouer(lieu, membres[0], membres[1], debut)
    const jouee = sceneGroupe(
      { lieu, participants: membres.map(participant), heure, faits },
      memoire,
      alea
    )
    memoire = jouee.memoire
    let instant = debut
    let fin = debut
    for (const replique of jouee.repliques) {
      const parleur = membres[replique.locuteur]
      if (!parleur) continue
      fin = dire(parleur.agentId, replique.texte, instant)
      instant = fin + SILENCE_MS
    }
    return fin
  }

  // Les envies montent, pour qui est au bureau.
  for (const p of personnages) {
    if (p.present)
      p.jauges = fairePasserLeTemps(p.jauges, dtMs, activiteDe(entree, p.agentId) === 'travaille')
  }

  // 0. Les sorties qui se terminent, ou qui n'ont plus lieu d'être ; ceux qui arrivent le matin
  //    ou qu'une activité appelle.
  for (const p of personnages) {
    if (!p.present && (!libre(p) || estArriveAuBureau(p.agentId, heure))) faireRevenir(p)
    if (!p.sortie) continue
    const sortie = p.sortie
    const finie = sortie.finA !== null && temps >= sortie.finA
    const abandonnee =
      sortie.finA === null && sortie.arriveA === undefined && temps - sortie.partiA > ABANDON_MS
    if (sortie.motif === 'echange') {
      if (finie || abandonnee || retenuAilleurs(p)) terminerSortie(p)
      continue
    }
    const plusLibre = !libre(p)
    if (sortie.motif === 'dejeuner') {
      if (plusLibre || !estMidi(heure) || abandonnee) terminerSortie(p)
      continue
    }
    // Une visite cesse quand le collègue visité n'est plus libre à son poste.
    const visite = TOUTES_LES_PLACES.get(sortie.placeId)
    const visiteSansObjet =
      visite?.genre === 'visite' && !disponiblePourUneVisite(collegueDeLaVisite(visite))
    if (finie || plusLibre || visiteSansObjet || abandonnee) terminerSortie(p)
  }

  // 1. Ce que les agents ont à se dire : celui qui parle part voir l'autre à son poste, ou
  //    l'utilisateur à son bureau, même s'il travaille. Un échange à la fois par agent ; quand il
  //    en a plusieurs, il fait sa tournée en allant chaque fois au plus proche, sans repasser par
  //    son poste : l'échange suivant part dans la même image que la fin du précédent.
  const echanges = entree.echanges ?? []
  const echangesConnus = new Set(echanges.map((e) => e.id))
  const pris = new Set(monde.echangesPris.filter((id) => echangesConnus.has(id)))
  const parAgent = new Map(personnages.map((p) => [p.agentId, p]))
  const enAttente = new Map<string, { echange: Echange; visite: Place }[]>()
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
    enAttente.set(de.agentId, [...(enAttente.get(de.agentId) ?? []), { echange, visite }])
  }
  for (const [deId, liste] of enAttente) {
    const de = parAgent.get(deId)
    if (!de || de.sortie?.echange) continue
    faireRevenir(de)
    // Un personnage qui vient d'apparaître n'est pas encore posé : il part de son poste.
    const ici = nouveaux.has(deId)
      ? (posteDe(de) ?? de)
      : { x: Math.round(de.x), y: Math.round(de.y) }
    const { echange } = liste.reduce((a, b) =>
      ecart(b.visite, ici) < ecart(a.visite, ici) ? b : a
    )
    const visite = liste.find((l) => l.echange === echange)?.visite ?? PLACE_VISITE_PATRON
    pris.add(echange.id)
    de.sortie = { motif: 'echange', placeId: visite.id, finA: null, partiA: temps, echange }
    // Le collègue parti se dégourdir les jambes revient à son poste.
    const collegue = parAgent.get(collegueVise(echange) ?? '')
    if (
      collegue?.sortie &&
      (collegue.sortie.motif === 'pause' || collegue.sortie.motif === 'attroupement')
    ) {
      terminerSortie(collegue)
    }
  }
  const attendus = new Set(
    personnages.flatMap((p) => {
      const vise = p.sortie?.echange ? collegueVise(p.sortie.echange) : null
      return vise === null ? [] : [vise]
    })
  )

  // 2. Les places imposées par l'activité. Chacune n'a qu'un occupant : celui qui l'a déjà la
  //    garde, les autres prennent la première libre, dans l'ordre de l'équipe. Qui attend un
  //    accord fait les cent pas près de son poste.
  const reservees = new Map<string, string>()
  const cibles = new Map<string, Place | null>()
  const demandes: { p: Personnage; reserves: readonly (readonly Place[])[] }[] = []
  for (const p of personnages) {
    if (!p.present) {
      cibles.set(p.agentId, null)
      continue
    }
    const activite = activiteDe(entree, p.agentId)
    const poste = posteDe(p)
    const centPas = poste ? CENT_PAS.get(poste.poste ?? -1) : undefined
    if (activite !== 'attend_accord') p.centPas = { bout: 0, repartA: null }
    if (activite === 'attend_accord' && centPas) {
      const place = centPas[p.centPas.bout]
      cibles.set(p.agentId, place)
      reservees.set(place.id, p.agentId)
    } else if (activite === 'attend_accord')
      demandes.push({ p, reserves: [PLACES_ATTENTE, PLACES_DETENTE] })
    else if (activite === 'en_reunion')
      demandes.push({ p, reserves: [PLACES_REUNION, PLACES_DETENTE] })
    else if (poste === null && !p.sortie) demandes.push({ p, reserves: [PLACES_DETENTE] })
    else if (!p.sortie && poste) {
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
    const estLibre = (pl: Place): boolean => !reservees.has(pl.id)
    let choisie: Place | null = null
    for (const reserve of reserves) {
      choisie =
        reserve.find((pl) => pl.id === p.placeId && estLibre(pl)) ?? reserve.find(estLibre) ?? null
      if (choisie) break
    }
    cibles.set(p.agentId, choisie)
    if (choisie) reservees.set(choisie.id, p.agentId)
  }

  // 3. Les sorties en cours gardent leur place si personne d'autre n'en a besoin. Celui qui
  //    vient parler à un collègue passe avant celui qui se promène ; si la place est déjà prise
  //    par un autre échange, le sien attend son tour.
  const sortis = personnages.filter((p) => p.sortie && p.present)
  sortis.sort((a, b) => Number(Boolean(b.sortie?.echange)) - Number(Boolean(a.sortie?.echange)))
  for (const p of sortis) {
    if (!p.sortie) continue
    const place = TOUTES_LES_PLACES.get(p.sortie.placeId)
    if (place && !reservees.has(place.id)) {
      cibles.set(p.agentId, place)
      reservees.set(place.id, p.agentId)
      continue
    }
    if (p.sortie.echange) pris.delete(p.sortie.echange.id)
    terminerSortie(p, NOUVEL_ESSAI_MS)
    const poste = posteDe(p)
    cibles.set(p.agentId, poste)
    if (poste) reservees.set(poste.id, p.agentId)
  }

  // 4. Les agents libres à leur poste : à midi ils vont déjeuner, et le reste du temps ils
  //    sortent au gré de leurs envies, jamais plus de deux ou trois à la fois (deux le soir,
  //    moins souvent). Celui qu'un collègue vient voir l'attend à son poste.
  const libresAuBureau = personnages.filter((p) => p.present && libre(p) && posteDe(p) !== null)
  const maximum = plafondDesPauses(libresAuBureau.length, soir)
  let enPause = libresAuBureau.filter(estEnPause).length
  const partir = (
    p: Personnage,
    place: Place,
    sortie: Omit<Sortie, 'placeId' | 'finA' | 'partiA'>
  ): void => {
    const poste = posteDe(p)
    if (poste && reservees.get(poste.id) === p.agentId) reservees.delete(poste.id)
    reservees.set(place.id, p.agentId)
    cibles.set(p.agentId, place)
    p.sortie = { ...sortie, placeId: place.id, finA: null, partiA: temps }
  }
  for (const p of libresAuBureau) {
    if (p.sortie || !auPoste(p) || attendus.has(p.agentId)) continue
    if (estMidi(heure) && heure >= heureDuDejeuner(p.agentId)) {
      const table = PLACES_CUISINE.find((pl) => !reservees.has(pl.id))
      if (table) {
        partir(p, table, { motif: 'dejeuner' })
        continue
      }
    }
    if (temps < p.prochaineSortieA) continue
    if (enPause >= maximum) {
      p.prochaineSortieA = temps + NOUVEL_ESSAI_MS * (1 + alea())
      continue
    }
    const envie = jaugesRessenties(p.jauges, heure)
    const poids = (pl: Place): number => {
      switch (pl.genre) {
        case 'cafe':
        case 'frigo':
          return 0.3 + 2 * envie.cafe
        case 'fontaine':
          return 0.3 + envie.bavarder + 0.5 * envie.cafe
        case 'fenetre':
        case 'detente':
        case 'detente_debout':
          return 0.3 + 2 * envie.fatigue
        case 'visite': {
          const collegue = collegueDeLaVisite(pl)
          return collegue ? 0.1 + 2 * envie.bavarder * affinite(p.agentId, collegue.agentId) : 0
        }
        default:
          return 0.3
      }
    }
    const possibles = [
      ...PLACES_SORTIE.filter((pl) => !reservees.has(pl.id)),
      ...PLACES_VISITE.filter((pl) => {
        const collegue = collegueDeLaVisite(pl)
        return collegue !== p && !reservees.has(pl.id) && disponiblePourUneVisite(collegue)
      })
    ]
    const choisie = tirerPondere(
      possibles.map((pl) => ({ valeur: pl, poids: poids(pl) })),
      alea
    )
    if (!choisie) {
      p.prochaineSortieA = temps + NOUVEL_ESSAI_MS * (1 + alea())
      continue
    }
    // Un attroupement, quand l'envie de bavarder presse : un ou deux collègues affins, libres à
    // leur poste, le rejoignent autour de la machine à café ou de la fontaine.
    const autour = (PLACES_AUTOUR.get(choisie.id) ?? []).filter((pl) => !reservees.has(pl.id))
    const invites =
      autour.length > 0 && alea() < envie.bavarder
        ? libresAuBureau
            .filter(
              (c) =>
                c !== p &&
                !c.sortie &&
                auPoste(c) &&
                !attendus.has(c.agentId) &&
                affinite(p.agentId, c.agentId) >= 0.5
            )
            .sort((a, b) => affinite(p.agentId, b.agentId) - affinite(p.agentId, a.agentId))
            .slice(0, Math.max(0, Math.min(autour.length, maximum - enPause - 1)))
        : []
    if (invites.length > 0) {
      const groupe = [p.agentId, ...invites.map((c) => c.agentId)]
      partir(p, choisie, { motif: 'attroupement', groupe })
      invites.forEach((c, i) => partir(c, autour[i], { motif: 'attroupement', groupe }))
      enPause += groupe.length
      continue
    }
    partir(p, choisie, { motif: 'pause' })
    enPause++
  }

  // 5. Chacun se dirige vers sa place, et avance.
  for (const p of personnages) {
    if (!p.present) continue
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
    if (activiteDe(entree, p.agentId) === 'attend_accord' && cible.genre === 'attente') {
      // Les cent pas : un arrêt à chaque bout, puis demi-tour.
      if (entree.mouvementReduit) continue
      if (p.centPas.repartA === null)
        p.centPas = { ...p.centPas, repartA: temps + ARRET_CENT_PAS_MS }
      else if (temps >= p.centPas.repartA)
        p.centPas = { bout: p.centPas.bout === 0 ? 1 : 0, repartA: null }
      continue
    }
    const sortie = p.sortie
    if (!sortie) continue
    if (sortie.motif === 'dejeuner') {
      if (sortie.finA === null) {
        p.sortie = {
          ...sortie,
          finA: Number.POSITIVE_INFINITY,
          prochaineSceneA: temps + SILENCE_MS + alea() * ENTRE_DEUX_CONVERSATIONS_MS
        }
        continue
      }
      if (temps < (sortie.prochaineSceneA ?? Infinity) || parleOuVaParler(p.agentId)) continue
      const voisin = voisinDe(p, personnages, entree, parleOuVaParler)
      const fin = voisin ? jouer(cible.genre, p, voisin, temps + SILENCE_MS) : temps
      p.sortie = {
        ...sortie,
        aBavarde: sortie.aBavarde || voisin !== undefined,
        prochaineSceneA: fin + ENTRE_DEUX_CONVERSATIONS_MS * (1 + alea())
      }
      continue
    }
    if (sortie.finA !== null) continue
    const echange = sortie.echange
    if (echange) {
      // Il parle quand le collègue est à son poste, ou après l'avoir attendu un moment.
      // L'utilisateur, lui, est toujours à son bureau, et ne répond pas dans le bureau.
      const arriveA = sortie.arriveA ?? temps
      const vers = echange.vers
      const collegue = vers === 'utilisateur' ? undefined : parAgent.get(vers.agentId)
      const present = vers === 'utilisateur' || (collegue !== undefined && auPoste(collegue))
      if (!present && temps - arriveA < ATTENTE_DU_COLLEGUE_MS) {
        p.sortie = { ...sortie, arriveA }
        continue
      }
      let fin = dire(p.agentId, echange.texte, temps)
      if (vers !== 'utilisateur' && present) {
        fin = dire(vers.agentId, vers.reponse, fin + SILENCE_MS)
      }
      for (const cle of echange.cles ?? []) memoire = retenir(memoire, p.agentId, cle)
      p.sortie = { ...sortie, arriveA, finA: fin + SILENCE_MS }
      continue
    }
    if (sortie.motif === 'attroupement' && sortie.groupe) {
      // On attend que le groupe soit là (un moment au plus), puis la conversation part : une
      // scène de groupe à trois ou quatre, une scène à deux sinon.
      const arriveA = sortie.arriveA ?? temps
      const membres = sortie.groupe
        .map((id) => parAgent.get(id))
        .filter((q): q is Personnage => q !== undefined && q.sortie?.motif === 'attroupement')
      const arrives = membres.filter((q) => estArrive(q))
      if (arrives.length < membres.length && temps - arriveA < ATTENTE_ATTROUPEMENT_MS) {
        p.sortie = { ...sortie, arriveA }
        continue
      }
      let fin = temps
      if (arrives.length >= 2) {
        fin = jouerEnGroupe(
          TOUTES_LES_PLACES.get(arrives[0].sortie?.placeId ?? '')?.genre ?? cible.genre,
          arrives.slice(0, 4),
          temps + SILENCE_MS
        )
      }
      const finA = Math.max(temps + DUREE_SORTIE_MS, fin + SILENCE_MS)
      for (const q of membres) {
        if (q.sortie)
          q.sortie = {
            ...q.sortie,
            finA,
            arriveA: q.sortie.arriveA ?? temps,
            aBavarde: arrives.length >= 2 && arrives.includes(q)
          }
      }
      continue
    }
    const facteur = cible.genre === 'fenetre' || cible.genre === 'detente' ? 1.6 : 1
    let finA = temps + DUREE_SORTIE_MS * facteur * (1 + alea())
    let aBavarde = false
    // Une petite scène en arrivant, parfois : le collègue visité ou un voisin lui répond, et la
    // conversation dure de deux à quatre répliques. Seul, on ne lâche qu'une remarque.
    if (alea() < PART_DES_PAUSES_BAVARDES) {
      const voisin =
        cible.genre === 'visite'
          ? collegueDeLaVisite(cible)
          : voisinDe(p, personnages, entree, parleOuVaParler)
      const fin = jouer(cible.genre, p, voisin, temps + SILENCE_MS)
      aBavarde = voisin !== undefined
      finA = Math.max(finA, fin + SILENCE_MS)
    }
    p.sortie = { ...sortie, finA, aBavarde }
  }

  // 6. Les réunions : ceux d'un même salon, assis en salle de réunion, parlent à tour de rôle,
  //    par scènes de groupe dès qu'ils sont trois (quatre au plus par scène, la table tourne) ;
  //    en sortant, l'un d'eux lâche une phrase dans le couloir.
  const reunions = reunionsDe(entree)
  const etats: Record<string, EtatReunion> = { ...monde.reunions }
  for (const p of personnages) {
    if (p.reunion === null || activiteDe(entree, p.agentId) === 'en_reunion') continue
    const etat = etats[p.reunion]
    if (etat && !etat.phraseDeSortie && p.present) {
      jouer('reunion', p, undefined, temps + SORTIE_DE_REUNION_MS)
      etats[p.reunion] = { ...etat, phraseDeSortie: true }
    }
    p.reunion = null
  }
  const enCours = new Set<string>()
  for (const reunion of reunions) {
    const membres = reunion.participants
      .map((id) => parAgent.get(id))
      .filter(
        (q): q is Personnage => q !== undefined && activiteDe(entree, q.agentId) === 'en_reunion'
      )
    if (membres.length < 2) continue
    enCours.add(reunion.id)
    for (const q of membres) q.reunion = reunion.id
    const etat = etats[reunion.id] ?? {
      prochaineA: temps + DEBUT_DE_REUNION_MS,
      tour: 0,
      phraseDeSortie: false
    }
    etats[reunion.id] = etat
    const assis = membres.filter(
      (q) => estArrive(q) && (placeDe(q)?.genre ?? '').startsWith('reunion')
    )
    if (assis.length < 2 || temps < etat.prochaineA) continue
    if (assis.some((q) => parleOuVaParler(q.agentId))) continue
    const taille = Math.min(4, assis.length)
    const autourDeLaTable = Array.from(
      { length: taille },
      (_, i) => assis[(etat.tour + i) % assis.length]
    )
    const fin = jouerEnGroupe('reunion', autourDeLaTable, temps)
    etats[reunion.id] = {
      ...etat,
      prochaineA: fin + SILENCE_MS * 2,
      tour: etat.tour + (taille >= 3 ? taille : 1)
    }
  }
  for (const id of Object.keys(etats)) {
    if (!enCours.has(id) && !personnages.some((p) => p.reunion === id)) delete etats[id]
  }

  for (const p of personnages) p.activite = activiteDe(entree, p.agentId)
  return { temps, personnages, paroles, echangesPris: [...pris], memoire, reunions: etats }
}

/** Les réunions données, ou, sans elles, une seule avec tous les agents en réunion. */
function reunionsDe(entree: EntreeSimulation): readonly Reunion[] {
  if (entree.reunions) return entree.reunions
  const participants = entree.equipe
    .map((m) => m.id)
    .filter((id) => activiteDe(entree, id) === 'en_reunion')
  return [{ id: 'reunion', participants }]
}

/** Le collègue libre et immobile le plus proche, à portée de voix, qui ne parle pas déjà. */
function voisinDe(
  p: Personnage,
  personnages: readonly Personnage[],
  entree: EntreeSimulation,
  parle: (agentId: string) => boolean
): Personnage | undefined {
  return personnages
    .filter(
      (q) =>
        q !== p &&
        q.present &&
        q.chemin.length === 0 &&
        activiteDe(entree, q.agentId) === 'libre' &&
        !parle(q.agentId) &&
        ecart(q, p) <= PORTEE_DE_VOIX
    )
    .sort((a, b) => ecart(a, p) - ecart(b, p))[0]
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

/** En réunion, la parole tourne : rend l'agent assis en réunion qui parle en ce moment, ou
 *  `null` (silence entre deux répliques, ou personne en réunion). */
export function orateurEnReunion(monde: Monde, entree: EntreeSimulation): string | null {
  const orateur = monde.personnages.find(
    (p) =>
      activiteDe(entree, p.agentId) === 'en_reunion' &&
      estArrive(p) &&
      (placeDe(p)?.genre ?? '').startsWith('reunion') &&
      paroleDe(monde, p.agentId) !== null
  )
  return orateur?.agentId ?? null
}
