import { randomUUID } from 'crypto'
import { rmSync, statSync } from 'fs'
import { basename, resolve } from 'path'
import { BrowserWindow, dialog, type OpenDialogOptions } from 'electron'
import { listSessions } from '@anthropic-ai/claude-agent-sdk'
import type { Api, Projet, ProjetDetecte, SessionClaude } from '@shared/contrat'
import { releverLesAutomatisations } from '../automatisations/automatisations'
import { supprimerEspacesDuProjet } from '../espaces/espaces'
import { supprimerFilsDuProjet } from '../fils/fils'
import { oublierLancement } from '../lancement/lancement'
import { fermerLesVuesDu } from '../navigateur/vues'
import { cheminDonnees } from '../noyau/stockage'
import { raisonEcarteeSurDisque } from './candidats'
import { clonerDepot, dossierDesClones } from './clonage'
import { cleDeDossier, enregistrerProjets, listerProjets, projetParId } from './registre'
import { reglagesDuDepot } from './reglages-du-depot'

export { listerProjets, projetParId }

/** Rend `null` si l'utilisateur annule. */
async function choisirDossier(titre: string): Promise<string | null> {
  const options: OpenDialogOptions = {
    title: titre,
    properties: ['openDirectory']
  }
  const fenetre = BrowserWindow.getFocusedWindow()
  const choix = fenetre
    ? await dialog.showOpenDialog(fenetre, options)
    : await dialog.showOpenDialog(options)
  return choix.canceled ? null : (choix.filePaths[0] ?? null)
}

function erreurDeDossier(dossier: string): string | null {
  const infos = statSync(dossier, { throwIfNoEntry: false })
  if (!infos) return `Le dossier « ${dossier} » n'existe pas.`
  if (!infos.isDirectory()) return `« ${dossier} » est un fichier, pas un dossier.`
  return null
}

async function importer(chemin?: string): Promise<Projet | null> {
  if (chemin !== undefined && chemin.trim() === '') {
    throw new Error('Indiquez le dossier du projet à importer.')
  }
  const choisi = chemin ?? (await choisirDossier('Importer un projet'))
  return choisi === null ? null : importerDossier(choisi)
}

function importerDossier(choisi: string): Projet {
  const dossier = resolve(choisi)
  const erreur = erreurDeDossier(dossier)
  if (erreur) throw new Error(erreur)

  const projets = listerProjets()
  const existant = projets.find((projet) => cleDeDossier(projet.chemin) === cleDeDossier(dossier))
  if (existant) return existant

  const projet: Projet = {
    id: randomUUID(),
    // La racine d'un disque (« C:\ ») n'a pas de nom de dossier : son chemin en tient lieu.
    nom: basename(dossier) || dossier,
    chemin: dossier,
    ajouteLe: new Date().toISOString()
  }
  enregistrerProjets([...projets, projet])
  return projet
}

/** Dossiers où Claude Code a déjà travaillé, encore présents et pas encore importés. */
async function detecter(): Promise<ProjetDetecte[]> {
  const importes = new Set(listerProjets().map((projet) => cleDeDossier(projet.chemin)))
  const parDossier = new Map<string, { chemin: string; dernierUsage: number; nombre: number }>()
  for (const session of await listSessions()) {
    if (!session.cwd) continue
    const cle = cleDeDossier(session.cwd)
    const connu = parDossier.get(cle)
    if (connu) {
      connu.nombre += 1
      connu.dernierUsage = Math.max(connu.dernierUsage, session.lastModified)
    } else {
      parDossier.set(cle, {
        chemin: resolve(session.cwd),
        dernierUsage: session.lastModified,
        nombre: 1
      })
    }
  }
  return [...parDossier]
    .filter(
      ([cle, dossier]) =>
        !importes.has(cle) &&
        erreurDeDossier(dossier.chemin) === null &&
        raisonEcarteeSurDisque(dossier.chemin) === null
    )
    .map(([, dossier]) => dossier)
    .sort((a, b) => b.dernierUsage - a.dernierUsage)
    .map((dossier) => ({
      nom: basename(dossier.chemin) || dossier.chemin,
      chemin: dossier.chemin,
      dernierUsage: new Date(dossier.dernierUsage).toISOString(),
      nombreSessions: dossier.nombre
    }))
}

async function sessionsClaude(projetId: string): Promise<SessionClaude[]> {
  const projet = projetParId(projetId)
  if (!projet) throw new Error("Ce projet n'est plus importé dans l'application.")
  const sessions = await listSessions({ dir: projet.chemin })
  return sessions
    .sort((a, b) => b.lastModified - a.lastModified)
    .map((session) => ({
      id: session.sessionId,
      resume: session.summary,
      modifieeLe: new Date(session.lastModified).toISOString()
    }))
}

export const serviceProjets: Api['projets'] = {
  async lister() {
    return listerProjets()
  },
  detecter,
  importer,
  dossierDesClones: async () => dossierDesClones(),
  choisirDossierDesClones: () => choisirDossier('Où ranger le projet ?'),
  async cloner(lien, dossierParent) {
    const clonage = await clonerDepot(lien, dossierParent)
    if (!clonage.reussi) return clonage
    const reglages = await reglagesDuDepot(clonage.dossier)
    if (reglages !== null) {
      return {
        reussi: false,
        message:
          "Ce dépôt est récupéré, mais pas encore importé : ses réglages Claude Code peuvent lancer des commandes sur ce poste sans demander d'accord. Lisez-les d'abord.",
        detail: reglages,
        aImporter: clonage.dossier
      }
    }
    return { reussi: true, projet: importerDossier(clonage.dossier) }
  },
  /** Le dossier du projet n'est jamais touché : seules les données de l'application partent. */
  async retirer(projetId) {
    // Un identifiant inconnu ne doit jamais devenir un chemin de fichier à supprimer.
    if (!projetParId(projetId)) return
    // Tant que le projet est connu : ses serveurs garderaient sinon leur port, sans bouton Stop.
    await oublierLancement(projetId)
    fermerLesVuesDu(projetId)
    supprimerFilsDuProjet(projetId)
    supprimerEspacesDuProjet(projetId)
    // Le canal a été retiré le 22/12/2026 : ses anciens messages partent encore avec le projet.
    rmSync(cheminDonnees('canaux', `${projetId}.json`), { force: true })
    enregistrerProjets(listerProjets().filter((projet) => projet.id !== projetId))
    // Celles de ce projet passent en pause tout de suite, sans attendre le prochain relevé.
    releverLesAutomatisations()
  },
  sessionsClaude
}
