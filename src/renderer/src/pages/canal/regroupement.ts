import type { MessageCanal } from '@shared/contrat'
import { memeAuteur } from '@shared/regles-canal'

// Mise en page du canal en fonctions pures : séparateurs de jour, messages d'un même auteur
// regroupés, mentions repérées, libellé « écrit… ». L'écran n'a plus qu'à les dessiner.

/** Deux messages d'un même auteur plus espacés que cela ne se regroupent plus. */
export const ECART_GROUPE_MS = 5 * 60_000

export type ElementCanal =
  | { type: 'jour'; cle: string; libelle: string }
  | {
      type: 'message'
      message: MessageCanal
      /** Premier du groupe : l'avatar et le prénom s'affichent. */
      debutDeGroupe: boolean
    }

const formatJourLong = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
})
const formatJourLongAnnee = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
})

function debutDuJour(instant: number): number {
  const date = new Date(instant)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

/** Clé d'un jour local, pour comparer deux dates sans fuseau en jeu. */
function cleDuJour(iso: string): string {
  const d = new Date(Date.parse(iso))
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** « Aujourd'hui », « Hier », sinon « lundi 3 décembre » (avec l'année si ce n'est pas la
 *  même). */
export function libelleDeJour(iso: string, maintenant: number): string {
  const instant = Date.parse(iso)
  const ecart = Math.round((debutDuJour(maintenant) - debutDuJour(instant)) / 86_400_000)
  if (ecart === 0) return "Aujourd'hui"
  if (ecart === 1) return 'Hier'
  const memeAnnee = new Date(instant).getFullYear() === new Date(maintenant).getFullYear()
  return (memeAnnee ? formatJourLong : formatJourLongAnnee).format(instant)
}

/** Les messages, du plus ancien au plus récent, avec un séparateur à chaque changement de jour. */
export function composerCanal(messages: MessageCanal[], maintenant: number): ElementCanal[] {
  const elements: ElementCanal[] = []
  let precedent: MessageCanal | undefined
  for (const message of messages) {
    const nouveauJour = !precedent || cleDuJour(precedent.date) !== cleDuJour(message.date)
    if (nouveauJour) {
      elements.push({
        type: 'jour',
        cle: cleDuJour(message.date),
        libelle: libelleDeJour(message.date, maintenant)
      })
    }
    const continue_ =
      !nouveauJour &&
      precedent !== undefined &&
      memeAuteur(precedent.auteur, message.auteur) &&
      message.citeId === undefined &&
      Date.parse(message.date) - Date.parse(precedent.date) < ECART_GROUPE_MS
    elements.push({ type: 'message', message, debutDeGroupe: !continue_ })
    precedent = message
  }
  return elements
}

export type PartieDeTexte = { type: 'texte'; texte: string } | { type: 'mention'; nom: string }

/** Repère les « @Prénom » qui désignent un membre de l'équipe ; les autres restent du texte. */
export function decouperMentions(texte: string, noms: readonly string[]): PartieDeTexte[] {
  const connus = new Set(noms.map((nom) => nom.toLocaleLowerCase('fr-FR')))
  const parties: PartieDeTexte[] = []
  let reste = ''
  let dernier = 0
  for (const trouve of texte.matchAll(/@([\p{L}][\p{L}\p{N}-]*)/gu)) {
    if (!connus.has(trouve[1].toLocaleLowerCase('fr-FR'))) continue
    const debut = trouve.index
    reste += texte.slice(dernier, debut)
    if (reste !== '') parties.push({ type: 'texte', texte: reste })
    reste = ''
    parties.push({ type: 'mention', nom: trouve[1] })
    dernier = debut + trouve[0].length
  }
  reste += texte.slice(dernier)
  if (reste !== '') parties.push({ type: 'texte', texte: reste })
  return parties
}

/** « Léa écrit… », « Léa et Tom écrivent… », « Léa, Tom et Kevin écrivent… ». `null` si
 *  personne n'écrit. */
export function libelleEcriture(noms: readonly string[]): string | null {
  if (noms.length === 0) return null
  if (noms.length === 1) return `${noms[0]} écrit…`
  const debut = noms.slice(0, -1).join(', ')
  return `${debut} et ${noms[noms.length - 1]} écrivent…`
}
