import { closeSync, lstatSync, openSync, readSync, statSync } from 'fs'
import { join, resolve } from 'path'
import type { Api, CopieDuProjet, FichierModifie } from '@shared/contrat'
import { baseResolue, filtresDu, git } from '../missions/fichiers-touches-acces'
import { lireCopiesDeTravail, type CopieDeTravail } from '../missions/fichiers-touches'
import { projetParId } from '../projets/registre'
import { analyserDiff, fichierNonSuivi, totaux } from './diff'
import { adresseWebDuDepot, liensDeBranche } from './liens'

// Le panneau « Changes » d'un fil : les copies de travail Git du projet et leur diff. Lecture
// seule, par les mêmes réglages neutres que le résumé des missions (`fichiers-touches-acces.ts`) :
// aucun filtre, diff externe ni conversion configurés par le dépôt ne s'exécutent.

const OPTIONS_DIFF = ['--no-color', '--no-ext-diff', '--no-textconv', '-M', '-U3']
/** Fichiers non suivis montrés au plus, et taille lue de chacun. */
const NON_SUIVIS_MAX = 200
const OCTETS_MAX_NON_SUIVI = 512 * 1024

function normaliser(chemin: string): string {
  const absolu = resolve(chemin).replace(/\\/g, '/').replace(/\/+$/, '')
  return process.platform === 'win32' ? absolu.toLowerCase() : absolu
}

/** Les copies du dépôt du projet, le dossier du projet d'abord. */
async function copiesDuDepot(cheminProjet: string): Promise<CopieDeTravail[]> {
  const copies = lireCopiesDeTravail(await git(cheminProjet, ['worktree', 'list', '--porcelain']))
  const projet = normaliser(cheminProjet)
  const principale = copies.find((copie) => normaliser(copie.chemin) === projet)
  const autres = copies.filter((copie) => copie !== principale && existe(copie.chemin))
  return [principale ?? { chemin: cheminProjet, branche: null }, ...autres]
}

function existe(chemin: string): boolean {
  try {
    return statSync(chemin).isDirectory()
  } catch {
    return false
  }
}

/** La branche principale du dépôt : celle que vise `origin/HEAD`, sinon celle du projet. */
async function branchePrincipale(cheminProjet: string, repli: string | null): Promise<string> {
  try {
    const visee = (
      await git(cheminProjet, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'])
    ).trim()
    if (visee) return visee.replace(/^origin\//, '')
  } catch {
    // Pas de dépôt distant, ou `origin/HEAD` jamais réglé : repli sur la branche du projet.
  }
  return repli ?? 'main'
}

async function adresseWeb(cheminProjet: string): Promise<string | null> {
  try {
    return adresseWebDuDepot(await git(cheminProjet, ['remote', 'get-url', 'origin']))
  } catch {
    return null
  }
}

async function estPoussee(dossier: string, branche: string): Promise<boolean> {
  try {
    await git(dossier, ['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branche}`])
    return true
  } catch {
    return false
  }
}

/** Ce à quoi une copie se compare : HEAD pour le dossier du projet (le non commité), sinon le
 *  point de départ de sa branche depuis la branche principale. */
async function baseDe(dossier: string, principale: boolean, defaut: string): Promise<string> {
  if (principale) return 'HEAD'
  return (
    (await baseResolue(dossier, defaut)) ??
    (await baseResolue(dossier, `origin/${defaut}`)) ??
    'HEAD'
  )
}

function lireDebut(chemin: string): { contenu: string | null; binaire: boolean; coupe: boolean } {
  const infos = lstatSync(chemin)
  // Un lien symbolique n'est pas suivi : il pourrait montrer un fichier hors du projet (le
  // dossier de données de l'application, par exemple). Il reste listé, sans contenu.
  if (!infos.isFile()) return { contenu: null, binaire: false, coupe: false }
  const taille = infos.size
  const tampon = Buffer.alloc(Math.min(taille, OCTETS_MAX_NON_SUIVI))
  const fd = openSync(chemin, 'r')
  try {
    readSync(fd, tampon, 0, tampon.length, 0)
  } finally {
    closeSync(fd)
  }
  if (tampon.includes(0)) return { contenu: null, binaire: true, coupe: false }
  return { contenu: tampon.toString('utf8'), binaire: false, coupe: taille > tampon.length }
}

async function nonSuivis(dossier: string, filtres: string[]): Promise<FichierModifie[]> {
  const sortie = await git(dossier, ['ls-files', '--others', '--exclude-standard', '-z'], filtres)
  const chemins = sortie.split('\0').filter(Boolean)
  return chemins.slice(0, NON_SUIVIS_MAX).map((chemin) => {
    try {
      const { contenu, binaire, coupe } = lireDebut(join(dossier, chemin))
      const fichier = fichierNonSuivi(chemin, contenu, binaire)
      if (coupe) fichier.tronque = true
      return fichier
    } catch {
      // Fichier disparu entre la liste et la lecture, ou illisible : il reste listé, sans contenu.
      return fichierNonSuivi(chemin, null, false)
    }
  })
}

async function diffDe(dossier: string, base: string): Promise<FichierModifie[]> {
  const filtres = await filtresDu(dossier)
  const suivis = analyserDiff(await git(dossier, ['diff', ...OPTIONS_DIFF, base, '--'], filtres))
  return [...suivis, ...(await nonSuivis(dossier, filtres))]
}

export const serviceChangements: Api['changements'] = {
  async copies(projetId) {
    const projet = projetParId(projetId)
    if (!projet) return []
    try {
      const copies = await copiesDuDepot(projet.chemin)
      const defaut = await branchePrincipale(projet.chemin, copies[0].branche)
      const web = await adresseWeb(projet.chemin)
      return await Promise.all(
        copies.map(async (copie, index): Promise<CopieDuProjet> => {
          const principale = index === 0
          const fichiers = await diffDe(copie.chemin, await baseDe(copie.chemin, principale, defaut))
          const { ajouts, suppressions } = totaux(fichiers)
          const partageable = web !== null && copie.branche !== null && copie.branche !== defaut
          return {
            dossier: copie.chemin,
            branche: copie.branche,
            principale,
            comparaison: principale ? 'non commité' : defaut,
            ajouts,
            suppressions,
            nombreFichiers: fichiers.length,
            liens:
              partageable && copie.branche
                ? liensDeBranche(
                    web,
                    copie.branche,
                    defaut,
                    await estPoussee(copie.chemin, copie.branche)
                  )
                : null
          }
        })
      )
    } catch (erreur) {
      console.error('Changements : Git en échec', erreur)
      return []
    }
  },

  async lire(projetId, dossier) {
    const projet = projetParId(projetId)
    if (!projet) throw new Error("Ce projet n'existe plus.")
    const copies = await copiesDuDepot(projet.chemin)
    const index = copies.findIndex((copie) => normaliser(copie.chemin) === normaliser(dossier))
    // Seules les copies du dépôt du projet se lisent : la fenêtre ne choisit pas un dossier libre.
    if (index < 0) throw new Error("Ce dossier n'est pas une copie de travail du projet.")
    const copie = copies[index]
    const defaut = await branchePrincipale(projet.chemin, copies[0].branche)
    return diffDe(copie.chemin, await baseDe(copie.chemin, index === 0, defaut))
  }
}
