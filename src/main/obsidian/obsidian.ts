import { readdir, readFile, stat } from 'fs/promises'
import { isAbsolute, join, relative, resolve } from 'path'
import { BrowserWindow, dialog, shell, type OpenDialogOptions } from 'electron'
import type { Api, CoffreObsidian } from '@shared/contrat'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { listerProjets, projetParId } from '../projets/registre'
import { ficheDuProjet, lireEntete, presenterFiche, type NoteDuCoffre } from './fiches'

// Le coffre Obsidian de l'utilisateur, en lecture seule : ce que ses notes disent d'un projet.
// Les fiches vont à la fenêtre, jamais à un agent par l'application : elles portent des adresses de
// serveurs.

/** Au-delà, le dossier choisi n'est sans doute pas un coffre : la lecture s'arrête. */
const NOTES_MAX = 5000

function fichier(): string {
  return cheminDonnees('obsidian.json')
}

function dossierDuCoffre(): string | null {
  return lireJson<{ dossier: string | null }>(fichier(), { dossier: null }).dossier
}

async function lireNotes(coffre: string): Promise<NoteDuCoffre[]> {
  const chemins: string[] = []
  const aVisiter = [coffre]
  for (let dossier = aVisiter.pop(); dossier !== undefined; dossier = aVisiter.pop()) {
    for (const entree of await readdir(dossier, { withFileTypes: true })) {
      // `.obsidian`, `.trash`, `.git` : la cuisine du coffre, pas des notes.
      if (entree.name.startsWith('.')) continue
      const chemin = join(dossier, entree.name)
      if (entree.isDirectory()) aVisiter.push(chemin)
      else if (entree.isFile() && /\.md$/i.test(entree.name)) chemins.push(chemin)
    }
    if (chemins.length > NOTES_MAX) {
      throw new Error(`Ce coffre dépasse ${NOTES_MAX} notes : il n'est pas lu.`)
    }
  }
  return Promise.all(
    chemins.map(async (chemin) => ({
      chemin: relative(coffre, chemin).replace(/\\/g, '/'),
      nom: chemin.slice(Math.max(chemin.lastIndexOf('\\'), chemin.lastIndexOf('/')) + 1, -3),
      // Une note verrouillée ou retirée à l'instant ne prive pas les projets des autres.
      entete: await readFile(chemin, 'utf8').then(lireEntete, () => null)
    }))
  )
}

const existe = (chemin: string): Promise<boolean> =>
  stat(chemin).then(
    () => true,
    () => false
  )

/** Le coffre a pu être déplacé, ou son disque retiré, depuis qu'il est choisi. */
async function lireCoffre(
  dossier: string
): Promise<{ notes: NoteDuCoffre[] } | { erreur: string }> {
  if (!(await existe(dossier))) return { erreur: `Le dossier « ${dossier} » est introuvable.` }
  if (!(await existe(join(dossier, '.obsidian')))) {
    return {
      erreur: `« ${dossier} » n'est pas un coffre Obsidian : il n'a pas de dossier « .obsidian ».`
    }
  }
  try {
    return { notes: await lireNotes(dossier) }
  } catch (erreur) {
    return { erreur: `Le coffre n'a pas pu être lu : ${(erreur as Error).message}` }
  }
}

async function situation(dossier: string): Promise<CoffreObsidian> {
  const lu = await lireCoffre(dossier)
  if ('erreur' in lu) return { dossier, erreur: lu.erreur, reconnus: [], sansFiche: [] }
  const { notes } = lu
  const projets = listerProjets()
  const aUneFiche = (projet: (typeof projets)[number]): boolean =>
    ficheDuProjet(projet, notes) !== undefined
  return {
    dossier,
    erreur: null,
    reconnus: projets.filter(aUneFiche).map(({ nom }) => nom),
    sansFiche: projets.filter((projet) => !aUneFiche(projet)).map(({ nom }) => nom)
  }
}

async function choisir(): Promise<CoffreObsidian | null> {
  const options: OpenDialogOptions = {
    title: 'Choisir le coffre Obsidian',
    properties: ['openDirectory', 'showHiddenFiles']
  }
  const fenetre = BrowserWindow.getFocusedWindow()
  const choix = fenetre
    ? await dialog.showOpenDialog(fenetre, options)
    : await dialog.showOpenDialog(options)
  const dossier = choix.canceled ? undefined : choix.filePaths[0]
  if (dossier === undefined) return null
  const lu = await situation(dossier)
  if (lu.erreur) throw new Error(lu.erreur)
  ecrireJson(fichier(), { dossier })
  return lu
}

export const serviceObsidian: Api['obsidian'] = {
  async coffre() {
    const dossier = dossierDuCoffre()
    return dossier === null ? null : situation(dossier)
  },
  choisir,
  async retirer() {
    ecrireJson(fichier(), { dossier: null })
  },
  async fiche(projetId) {
    const projet = projetParId(projetId)
    if (!projet) throw new Error("Ce projet n'est plus importé dans l'application.")
    const coffre = dossierDuCoffre()
    if (coffre === null) return { etat: 'sans_coffre' }
    const lu = await lireCoffre(coffre)
    if ('erreur' in lu) return { etat: 'illisible', message: lu.erreur }
    const { notes } = lu
    const note = ficheDuProjet(projet, notes)
    if (!note) {
      const illisibles = notes.filter(({ entete }) => entete === null).map(({ nom }) => nom)
      return { etat: 'introuvable', coffre, illisibles }
    }
    if (note.entete === null) {
      return { etat: 'illisible', message: `La note « ${note.nom} » ou son en-tête ne se lit pas.` }
    }
    return { etat: 'trouvee', fiche: presenterFiche(note, notes) }
  },
  async ouvrir(note) {
    const coffre = dossierDuCoffre()
    if (coffre === null) throw new Error("Aucun coffre Obsidian n'est relié.")
    const chemin = resolve(coffre, note)
    const ecart = relative(coffre, chemin)
    if (ecart.startsWith('..') || isAbsolute(ecart) || !/\.md$/i.test(chemin)) {
      throw new Error("Cette note n'est pas dans le coffre.")
    }
    if (!(await existe(chemin))) throw new Error("Cette note n'existe plus dans le coffre.")
    await shell.openExternal(`obsidian://open?path=${encodeURIComponent(chemin)}`)
  }
}
