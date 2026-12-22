import { app, BrowserWindow, net } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { Api, EtatMiseAJour, SituationMiseAJour } from '@shared/contrat'
import { fermetureAcceptee } from '../fermeture'
import { diffuser } from '../noyau/diffusion'
import { adresseDerniereVersion, adresseTelechargement, etiquetteDeLaReponse } from './depot'

/** Adresse du dépôt des versions, fixée à la construction (voir `electron.vite.config.ts`). */
declare const __DEPOT_MAJ__: string

const INTERVALLE_ENTRE_RECHERCHES_MS = 4 * 60 * 60 * 1000
const DELAI_REPONSE_API_MS = 15_000

// Hors version installée, rien ne se cherche, sauf pour vérifier le mécanisme : cette variable
// désigne alors un dépôt de remplacement (voir CLAUDE.md, « Vérifier en vrai »).
const depot = app.isPackaged ? __DEPOT_MAJ__ : process.env['OFFICEWORKING_MAJ_ESSAI']

let situation: SituationMiseAJour = {
  versionActuelle: app.getVersion(),
  etat: { type: depot ? 'a_jour' : 'inactive' }
}

function changerEtat(etat: EtatMiseAJour): void {
  situation = { ...situation, etat }
  diffuser({ type: 'mise_a_jour_modifiee', situation })
}

/** Dossier de la dernière version publiée. Une panne du serveur, une réponse illisible ou
 *  introuvable lève une exception : la vérification n'a pas pu se faire. GitHub répond 404 aussi
 *  pour un dépôt privé ou une adresse fausse : ce n'est jamais « à jour ». */
async function dossierDeLaDerniereVersion(adresseDuDepot: string): Promise<string> {
  const api = adresseDerniereVersion(adresseDuDepot)
  if (!api) throw new Error("L'adresse du dépôt des versions n'est pas valide.")
  const reponse = await net.fetch(api, { signal: AbortSignal.timeout(DELAI_REPONSE_API_MS) })
  if (!reponse.ok) throw new Error(`Le dépôt des versions a répondu ${reponse.status}.`)
  const etiquette = etiquetteDeLaReponse(await reponse.json())
  if (!etiquette) throw new Error("La dernière version du dépôt n'a pas l'étiquette attendue.")
  const dossier = adresseTelechargement(adresseDuDepot, etiquette)
  if (!dossier)
    throw new Error("L'adresse de téléchargement de la dernière version n'est pas valide.")
  return dossier
}

async function rechercher(): Promise<void> {
  if (!depot) return
  const { type } = situation.etat
  if (type === 'recherche' || type === 'telechargement' || type === 'prete') return

  changerEtat({ type: 'recherche' })
  try {
    const dossier = await dossierDeLaDerniereVersion(depot)
    autoUpdater.setFeedURL({ provider: 'generic', url: dossier })
    const resultat = await autoUpdater.checkForUpdates()
    // L'événement `error` de l'updater dit déjà l'échec d'un téléchargement ; sans ce
    // rattrapage, la même erreur ressortirait en rejet non traité.
    resultat?.downloadPromise?.catch(() => undefined)
  } catch (erreur) {
    console.error('Mise à jour : vérification impossible.', erreur)
    changerEtat({ type: 'impossible' })
  }
}

/** Branche l'updater, cherche une version maintenant, puis toutes les quelques heures. Ne fait
 *  rien hors de la version installée ou sans adresse de dépôt. */
export function demarrerMisesAJour(): void {
  if (!depot) return
  if (!app.isPackaged) autoUpdater.forceDevUpdateConfig = true
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('update-not-available', () => changerEtat({ type: 'a_jour' }))
  autoUpdater.on('update-available', ({ version }) =>
    changerEtat({ type: 'telechargement', version, pourcentage: 0 })
  )
  autoUpdater.on('download-progress', ({ percent }) => {
    if (situation.etat.type !== 'telechargement') return
    changerEtat({ ...situation.etat, pourcentage: Math.round(percent) })
  })
  autoUpdater.on('update-downloaded', ({ version }) => changerEtat({ type: 'prete', version }))
  // L'updater journalise lui-même l'erreur.
  autoUpdater.on('error', () => changerEtat({ type: 'impossible' }))

  void rechercher()
  setInterval(() => void rechercher(), INTERVALLE_ENTRE_RECHERCHES_MS).unref()
}

export const serviceMiseAJour: Api['miseAJour'] = {
  async etat() {
    return situation
  },

  rechercher,

  async installer() {
    if (situation.etat.type !== 'prete')
      throw new Error("Aucune mise à jour n'est prête à installer.")
    // Avant l'installeur, qui n'attend pas : la fenêtre ne peut plus être retenue ensuite.
    if (!(await fermetureAcceptee(BrowserWindow.getAllWindows()[0] ?? null, 'Redémarrer'))) return
    // Silencieux, puis relance de l'application sur la nouvelle version.
    autoUpdater.quitAndInstall(true, true)
  }
}
