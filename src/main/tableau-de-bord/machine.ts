import type { EtatMachine } from '@shared/contrat'
import { statfs } from 'fs/promises'
import { cpus, freemem, homedir, hostname, totalmem } from 'os'
import { setTimeout as attendre } from 'timers/promises'
import {
  disqueLibreOctets,
  enGo,
  pourcentageMemoire,
  pourcentageProcesseur,
  releverProcesseur,
  type ReleveProcesseur
} from './calculs-machine'

/** Plus courte durée de mesure : Windows fait avancer les temps des cœurs par paliers de
 *  quelques millisecondes, et deux relevés trop proches (le double appel de React en mode
 *  strict) donneraient une charge fantaisiste. Assez court pour que l'écran ne semble pas
 *  attendre. */
const COURT_INSTANT_MS = 250

/** Relevé du dernier appel : la charge affichée est celle de l'intervalle entre deux
 *  rafraîchissements du tableau de bord. */
let precedent: { releve: ReleveProcesseur; instantMs: number } | null = null

function relever(): { releve: ReleveProcesseur; instantMs: number } {
  return { releve: releverProcesseur(cpus()), instantMs: Date.now() }
}

async function mesurerProcesseur(): Promise<number> {
  let avant = precedent
  if (avant === null || Date.now() - avant.instantMs < COURT_INSTANT_MS) {
    avant = relever()
    await attendre(COURT_INSTANT_MS)
  }
  const apres = relever()
  precedent = apres
  // En un quart de seconde les temps des cœurs avancent toujours ; s'ils ne l'ont pas fait,
  // le poste n'a rien compté et 0 % est la seule lecture honnête.
  return pourcentageProcesseur(avant.releve, apres.releve) ?? 0
}

export async function etatMachine(): Promise<EtatMachine> {
  const [processeurPourcent, disque] = await Promise.all([mesurerProcesseur(), statfs(homedir())])
  const memoireTotale = totalmem()
  return {
    nom: hostname(),
    processeurPourcent,
    memoirePourcent: pourcentageMemoire(freemem(), memoireTotale),
    memoireTotaleGo: enGo(memoireTotale),
    disqueLibreGo: enGo(disqueLibreOctets(disque))
  }
}
