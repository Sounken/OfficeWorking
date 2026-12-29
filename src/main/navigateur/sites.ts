import { demanderAccord, type ContexteAccord } from '../accords/accords'
import { lireGardeFousLocaux } from '../accords/garde-fous-acces'
import { suiteSelonLeMode } from '../accords/mode'
import { lireReglages } from '../reglages/reglages'
import { estLocale } from './adresses'
import { interdictionDuSite } from './interdits'

// Où un agent peut aller. Un serveur de ce poste est libre, un site interdit ne s'ouvre jamais, et
// les autres suivent le mode d'accord : libres en automatique, à accorder sinon.

/** Sites accordés, par fil et jusqu'à la fermeture de l'application. */
const accordes = new Map<string, Set<string>>()

/** Ce qui distingue un agent au travail d'un autre : son fil, sinon sa mission. */
export const cleDe = ({ filId, missionId, agentId }: ContexteAccord): string =>
  filId ?? missionId ?? agentId

/** Le site d'une adresse, port compris : un autre port est un autre service. */
export function siteDe(adresse: string): string {
  return new URL(adresse).origin
}

const interdictionDe = (adresse: string): string | null =>
  estLocale(adresse) ? null : interdictionDuSite(adresse, lireGardeFousLocaux())

/** Vrai si l'agent peut y être sans rien demander. */
export function siteLibre(contexte: ContexteAccord, adresse: string): boolean {
  if (estLocale(adresse)) return true
  if (interdictionDe(adresse) !== null) return false
  return (
    suiteSelonLeMode(lireReglages().modeAccord, 'site') === 'partir' ||
    accordes.get(cleDe(contexte))?.has(siteDe(adresse)) === true
  )
}

/** `null` : l'agent peut y aller. Sinon, pourquoi non, en une phrase pour lui. */
export async function refusDuSite(
  contexte: ContexteAccord,
  adresse: string,
  signal: AbortSignal
): Promise<string | null> {
  if (siteLibre(contexte, adresse)) return null
  const interdiction = interdictionDe(adresse)
  if (interdiction) return interdiction
  const { host } = new URL(adresse)
  const reponse = await demanderAccord(
    contexte,
    {
      motif: 'site',
      resume: `Aller sur ${host} avec votre session, y lire et y cliquer, dans ce fil et jusqu'à la fermeture de l'application`,
      detail: `${adresse}\nCe que la page affiche est envoyé à Claude.`
    },
    signal
  )
  if (reponse === 'refuser') {
    return `L'utilisateur n'a pas accordé ${host}. Continue sans ce site.`
  }
  const siens = accordes.get(cleDe(contexte)) ?? new Set<string>()
  const site = siteDe(adresse)
  siens.add(site)
  // Un site ouvert en http renvoie d'ordinaire vers le même en https : c'est le même accord.
  if (/^http:\/\/[^:]+$/.test(site)) siens.add(site.replace('http:', 'https:'))
  accordes.set(cleDe(contexte), siens)
  return null
}
