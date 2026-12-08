import {
  RECHERCHE_DUREE_MAX_MS,
  RECHERCHE_RESULTATS_MAX,
  RECHERCHE_TEXTE_MAX,
  RECHERCHE_TEXTE_MIN,
  type Fil,
  type Message,
  type RechercheFils,
  type ResultatRecherche,
  type Surlignage
} from '@shared/contrat'

// Recherche d'un texte dans les fils : fonctions pures, sans Electron ni stockage. Les journaux
// sont lus par l'appelant, fil par fil, au moment de la recherche : rien n'est indexé ni gardé.

/** Signes gardés avant et après le passage trouvé dans un extrait. */
const CONTEXTE_AVANT = 50
const CONTEXTE_APRES = 110
/** Le temps est relu tous les N messages, pas à chaque message. */
const MESSAGES_ENTRE_DEUX_MESURES = 100

/** Lettres que la décomposition Unicode ne sépare pas. */
const LIGATURES: Record<string, string> = { œ: 'oe', æ: 'ae', ß: 'ss' }

interface TexteNormalise {
  texte: string
  /** Pour chaque signe de `texte`, la position du signe d'origine… */
  debuts: number[]
  /** … et la fin (exclue) de ce signe d'origine. */
  fins: number[]
}

/** Minuscules, sans accents ni ligatures, chaque suite de blancs réduite à une espace. Garde le
 *  lien de chaque signe avec sa place dans le texte d'origine, pour surligner au bon endroit. */
export function normaliser(origine: string): TexteNormalise {
  let texte = ''
  const debuts: number[] = []
  const fins: number[] = []
  let position = 0
  for (const signe of origine) {
    const fin = position + signe.length
    if (/\s/.test(signe)) {
      if (!texte.endsWith(' ')) {
        texte += ' '
        debuts.push(position)
        fins.push(fin)
      }
    } else {
      const minuscule = signe.toLowerCase()
      const simple = LIGATURES[minuscule] ?? minuscule.normalize('NFD').replace(/\p{M}/gu, '')
      for (const lettre of simple) {
        texte += lettre
        debuts.push(position)
        fins.push(fin)
      }
    }
    position = fin
  }
  return { texte, debuts, fins }
}

/** Le texte cherché, tel qu'on le compare ; une erreur en une phrase s'il ne convient pas. */
export function texteCherche(saisie: unknown): string {
  if (typeof saisie !== 'string') throw new Error('Le texte cherché est illisible.')
  const nettoye = saisie.trim()
  if (nettoye.length > RECHERCHE_TEXTE_MAX) {
    throw new Error(`Le texte cherché dépasse ${RECHERCHE_TEXTE_MAX} signes.`)
  }
  const cherche = normaliser(nettoye).texte
  if (cherche.length < RECHERCHE_TEXTE_MIN) {
    throw new Error(`Cherchez au moins ${RECHERCHE_TEXTE_MIN} lettres.`)
  }
  return cherche
}

/** Positions (dans le texte normalisé) de chaque apparition, sans chevauchement. */
function apparitions(normalise: string, cherche: string): number[] {
  const positions: number[] = []
  let depart = normalise.indexOf(cherche)
  while (depart !== -1) {
    positions.push(depart)
    depart = normalise.indexOf(cherche, depart + cherche.length)
  }
  return positions
}

/** Le passage autour de la première apparition, sur une ligne, avec chaque apparition qu'il
 *  contient surlignée. `null` si le texte n'apparaît pas. */
export function extraire(
  origine: string,
  cherche: string
): { extrait: string; surlignages: Surlignage[] } | null {
  const normalise = normaliser(origine)
  const premiere = normalise.texte.indexOf(cherche)
  if (premiere === -1) return null

  const debutTrouve = normalise.debuts[premiere]
  const finTrouve = normalise.fins[premiere + cherche.length - 1]
  let debut = Math.max(0, debutTrouve - CONTEXTE_AVANT)
  let fin = Math.min(origine.length, finTrouve + CONTEXTE_APRES)
  // Coupé à une espace quand il y en a une près du bord : pas de mot tronqué.
  if (debut > 0) {
    const espace = origine.indexOf(' ', debut)
    if (espace !== -1 && espace < debutTrouve) debut = espace + 1
  }
  if (fin < origine.length) {
    const espace = origine.lastIndexOf(' ', fin)
    if (espace > finTrouve) fin = espace
  }
  const passage = origine.slice(debut, fin).replace(/\s+/g, ' ').trim()
  const avant = debut > 0 ? '… ' : ''
  const apres = fin < origine.length ? ' …' : ''

  // Les surlignages se calculent sur le passage tel qu'il s'affiche.
  const dansLePassage = normaliser(passage)
  const surlignages = apparitions(dansLePassage.texte, cherche).map((position) => ({
    debut: avant.length + dansLePassage.debuts[position],
    fin: avant.length + dansLePassage.fins[position + cherche.length - 1]
  }))
  return { extrait: `${avant}${passage}${apres}`, surlignages }
}

export interface BornesRecherche {
  resultatsMax: number
  dureeMaxMs: number
  /** Horloge en millisecondes ; remplaçable dans les tests. */
  horloge: () => number
}

const BORNES_PAR_DEFAUT: BornesRecherche = {
  resultatsMax: RECHERCHE_RESULTATS_MAX,
  dureeMaxMs: RECHERCHE_DUREE_MAX_MS,
  horloge: () => performance.now()
}

/** Cherche dans les titres puis les messages des fils, des plus récents aux plus anciens. Les
 *  messages d'un fil ne sont lus que s'il reste du temps et de la place. */
export function rechercherDansLesFils(
  fils: readonly Fil[],
  lireMessages: (filId: string) => readonly Message[],
  saisie: unknown,
  bornes: Partial<BornesRecherche> = {}
): RechercheFils {
  const { resultatsMax, dureeMaxMs, horloge } = { ...BORNES_PAR_DEFAUT, ...bornes }
  const cherche = texteCherche(saisie)
  const depart = horloge()
  const resultats: ResultatRecherche[] = []
  const tempsEcoule = (): boolean => horloge() - depart > dureeMaxMs
  const pleine = (): boolean => resultats.length >= resultatsMax

  const recents = [...fils].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
  for (const fil of recents) {
    if (pleine() || tempsEcoule()) return { resultats, incomplete: true }
    const titre = extraire(fil.titre, cherche)
    if (titre) {
      resultats.push({
        filId: fil.id,
        messageId: null,
        auteur: null,
        date: fil.modifieLe,
        ...titre
      })
    }

    const messages = lireMessages(fil.id)
    for (let i = messages.length - 1; i >= 0; i--) {
      if (pleine()) return { resultats, incomplete: true }
      if ((messages.length - 1 - i) % MESSAGES_ENTRE_DEUX_MESURES === 0 && tempsEcoule()) {
        return { resultats, incomplete: true }
      }
      const message = messages[i]
      const trouve = extraire(message.texte, cherche)
      if (trouve) {
        resultats.push({
          filId: fil.id,
          messageId: message.id,
          auteur: message.auteur,
          date: message.date,
          ...trouve
        })
      }
    }
  }
  return { resultats, incomplete: false }
}
