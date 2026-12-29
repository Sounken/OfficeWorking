import { demanderAccord, type ContexteAccord } from '../accords/accords'
import { estLocale } from './adresses'

// Où un agent peut aller. Un serveur de ce poste est libre ; un autre site attend l'accord de
// l'utilisateur, quel que soit le mode réglé, car l'agent y agit avec la session qu'il y a ouverte.

/** Sites accordés, par fil et jusqu'à la fermeture de l'application. */
const accordes = new Map<string, Set<string>>()

/** Le site d'une adresse, port compris : un autre port est un autre service. */
export function siteDe(adresse: string): string {
  return new URL(adresse).origin
}

export async function siteAccorde(
  contexte: ContexteAccord,
  adresse: string,
  signal: AbortSignal
): Promise<boolean> {
  if (estLocale(adresse)) return true
  const site = siteDe(adresse)
  const cle = contexte.filId ?? contexte.missionId ?? contexte.agentId
  if (accordes.get(cle)?.has(site)) return true
  const reponse = await demanderAccord(
    contexte,
    {
      motif: 'site',
      resume: `Aller sur ${new URL(adresse).host}, y lire et y cliquer à votre place, jusqu'à la fin de ce fil`,
      detail: adresse
    },
    signal
  )
  if (reponse === 'refuser') return false
  accordes.set(cle, (accordes.get(cle) ?? new Set()).add(site))
  return true
}
