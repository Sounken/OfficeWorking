// Repère, pendant un tour, un agent qui relance la même commande et qui échoue à chaque fois.
// L'alerte prévient seulement : le tour continue. Aucune dépendance au SDK, se teste seul.

/** Échecs de la même commande, sans réussite entre eux, à partir desquels on prévient. */
export const SEUIL_BOUCLE = 3
const LONGUEUR_MAX_COMMANDE = 300

const OUTILS_DE_COMMANDE = new Set(['Bash', 'PowerShell'])

export interface SuiviBoucle {
  /** Appels en attente de leur résultat : identifiant de l'appel → commande normalisée. */
  readonly appels: Map<string, string>
  /** Échecs à la suite, par commande normalisée ; une réussite remet à zéro. */
  readonly echecs: Map<string, number>
  /** Commandes déjà signalées dans ce tour : une seule alerte par commande. */
  readonly signalees: Set<string>
}

export interface Boucle {
  commande: string
  echecs: number
}

export function nouveauSuiviBoucle(): SuiviBoucle {
  return { appels: new Map(), echecs: new Map(), signalees: new Set() }
}

/** La commande d'un appel de shell, sur une ligne, espaces resserrés ; `null` pour un autre outil
 *  ou une commande vide. La description et le délai de l'appel n'en font pas partie. */
export function commandeDeLAppel(outil: string, entree: Record<string, unknown>): string | null {
  if (!OUTILS_DE_COMMANDE.has(outil)) return null
  const commande = entree.command
  if (typeof commande !== 'string') return null
  const normalisee = commande.replace(/\s+/g, ' ').trim()
  return normalisee === '' ? null : normalisee
}

export function noterAppel(
  suivi: SuiviBoucle,
  appelId: string,
  outil: string,
  entree: Record<string, unknown>
): void {
  const commande = commandeDeLAppel(outil, entree)
  if (commande !== null) suivi.appels.set(appelId, commande)
}

/** Note le résultat d'un appel. Rend la boucle quand la commande atteint le seuil d'échecs pour
 *  la première fois dans le tour, `null` sinon (autre outil, réussite, déjà signalée). */
export function noterResultat(
  suivi: SuiviBoucle,
  appelId: string,
  enErreur: boolean
): Boucle | null {
  const commande = suivi.appels.get(appelId)
  if (commande === undefined) return null
  suivi.appels.delete(appelId)
  if (!enErreur) {
    suivi.echecs.delete(commande)
    return null
  }
  const echecs = (suivi.echecs.get(commande) ?? 0) + 1
  suivi.echecs.set(commande, echecs)
  if (echecs < SEUIL_BOUCLE || suivi.signalees.has(commande)) return null
  suivi.signalees.add(commande)
  return { commande: tronquer(commande), echecs }
}

function tronquer(commande: string): string {
  return commande.length <= LONGUEUR_MAX_COMMANDE
    ? commande
    : `${commande.slice(0, LONGUEUR_MAX_COMMANDE - 1)}…`
}

/** Le message de l'application dans le fil. La commande est citée sans pouvoir casser la mise en
 *  forme : entre guillemets si elle contient un accent grave. */
export function texteAlerteBoucle(prenomAgent: string, boucle: Boucle): string {
  const citee = boucle.commande.includes('`') ? `« ${boucle.commande} »` : `\`${boucle.commande}\``
  return `⚠️ ${prenomAgent} a relancé ${boucle.echecs} fois la même commande en échec : ${citee}. Rien n'est arrêté : à vous de voir s'il faut interrompre.`
}
