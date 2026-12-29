import { closeSync, existsSync, lstatSync, openSync, readSync, statSync } from 'fs'
import { dirname, join, resolve } from 'path'
import type { Api, CopieDuProjet, FichierModifie, LiensDeBranche } from '@shared/contrat'
import { baseResolue, filtresDu, git } from '../missions/fichiers-touches-acces'
import { lireCopiesDeTravail, type CopieDeTravail } from '../missions/fichiers-touches'
import { projetParId } from '../projets/registre'
import { analyserDiff, fichierNonSuivi, lireNumstat, type Totaux } from './diff'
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

/** La branche principale du dépôt : celle que vise `origin/HEAD`, sinon `main` ou `master` si
 *  elle existe (un dépôt créé sur le poste n'a pas d'`origin/HEAD`), sinon celle du projet. */
async function branchePrincipale(cheminProjet: string, repli: string | null): Promise<string> {
  try {
    const visee = (
      await git(cheminProjet, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'])
    ).trim()
    if (visee) return visee.replace(/^origin\//, '')
  } catch {
    // Pas de dépôt distant, ou `origin/HEAD` jamais réglé : repli sur les noms d'usage.
  }
  const usuelles = await git(cheminProjet, [
    'for-each-ref',
    '--format=%(refname:lstrip=-1)',
    'refs/heads/main',
    'refs/heads/master',
    'refs/remotes/origin/main',
    'refs/remotes/origin/master'
  ])
  const noms = usuelles.split(/\r?\n/)
  return ['main', 'master'].find((nom) => noms.includes(nom)) ?? repli ?? 'main'
}

async function adresseWeb(cheminProjet: string): Promise<string | null> {
  try {
    return adresseWebDuDepot(await git(cheminProjet, ['remote', 'get-url', 'origin']))
  } catch {
    return null
  }
}

/** Ce que le dépôt distant a de la branche, d'après la référence locale `origin/…`, sans réseau. */
async function etatDePoussee(
  dossier: string,
  branche: string
): Promise<Pick<LiensDeBranche, 'poussee' | 'commitsAPousser'>> {
  try {
    const distante = `refs/remotes/origin/${branche}`
    const nombre = await git(dossier, ['rev-list', '--count', `${distante}..HEAD`, '--'])
    return { poussee: true, commitsAPousser: Number(nombre.trim()) || 0 }
  } catch {
    // Référence absente : la branche n'a jamais été poussée.
    return { poussee: false, commitsAPousser: 0 }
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

async function cheminsNonSuivis(dossier: string, filtres: string[]): Promise<string[]> {
  const sortie = await git(dossier, ['ls-files', '--others', '--exclude-standard', '-z'], filtres)
  return sortie.split('\0').filter(Boolean)
}

function lireNonSuivi(dossier: string, chemin: string): FichierModifie {
  try {
    const { contenu, binaire, coupe } = lireDebut(join(dossier, chemin))
    const fichier = fichierNonSuivi(chemin, contenu, binaire)
    if (coupe) fichier.tronque = true
    return fichier
  } catch {
    // Fichier disparu entre la liste et la lecture, ou illisible : il reste listé, sans contenu.
    return fichierNonSuivi(chemin, null, false)
  }
}

async function diffDe(dossier: string, base: string): Promise<FichierModifie[]> {
  const filtres = await filtresDu(dossier)
  const [diff, chemins] = await Promise.all([
    git(dossier, ['diff', ...OPTIONS_DIFF, base, '--'], filtres),
    cheminsNonSuivis(dossier, filtres)
  ])
  return [
    ...analyserDiff(diff),
    ...chemins.slice(0, NON_SUIVIS_MAX).map((chemin) => lireNonSuivi(dossier, chemin))
  ]
}

/** Lignes des fichiers non suivis déjà comptés, par copie : le panneau relit ses totaux à
 *  intervalle régulier, et un fichier inchangé (taille et date) n'a pas à être relu. Remplacé à
 *  chaque lecture d'une copie : il ne garde pas les fichiers disparus. */
interface LignesComptees {
  taille: number
  date: number
  lignes: number
}
const lignesConnues = new Map<string, Map<string, LignesComptees>>()

function lignesNonSuivies(dossier: string, chemins: string[]): number {
  const avant = lignesConnues.get(dossier)
  const apres = new Map<string, LignesComptees>()
  let total = 0
  for (const chemin of chemins) {
    try {
      const infos = lstatSync(join(dossier, chemin))
      const connue = avant?.get(chemin)
      const comptee =
        connue?.taille === infos.size && connue.date === infos.mtimeMs
          ? connue
          : {
              taille: infos.size,
              date: infos.mtimeMs,
              lignes: lireNonSuivi(dossier, chemin).ajouts
            }
      apres.set(chemin, comptee)
      total += comptee.lignes
    } catch {
      // Fichier disparu depuis la liste : il ne compte plus.
    }
  }
  lignesConnues.set(dossier, apres)
  return total
}

/** Les totaux d'une copie, sans lire ses diffs. */
async function totauxDe(dossier: string, base: string): Promise<Totaux> {
  const filtres = await filtresDu(dossier)
  const [numstat, chemins] = await Promise.all([
    git(
      dossier,
      ['diff', '--numstat', '-z', '--no-color', '--no-ext-diff', '--no-textconv', '-M', base, '--'],
      filtres
    ),
    cheminsNonSuivis(dossier, filtres)
  ])
  const suivis = lireNumstat(numstat)
  const montres = chemins.slice(0, NON_SUIVIS_MAX)
  return {
    ajouts: suivis.ajouts + lignesNonSuivies(dossier, montres),
    suppressions: suivis.suppressions,
    fichiers: suivis.fichiers + montres.length
  }
}

async function decrireCopie(
  copie: CopieDeTravail,
  principale: boolean,
  defaut: string,
  web: string | null
): Promise<CopieDuProjet> {
  const { branche } = copie
  const commun = {
    dossier: copie.chemin,
    branche,
    principale,
    comparaison: principale ? 'non commité' : defaut
  }
  try {
    const partageable = web !== null && branche !== null && branche !== defaut
    const [total, poussee] = await Promise.all([
      baseDe(copie.chemin, principale, defaut).then((base) => totauxDe(copie.chemin, base)),
      partageable ? etatDePoussee(copie.chemin, branche) : null
    ])
    return {
      ...commun,
      ajouts: total.ajouts,
      suppressions: total.suppressions,
      nombreFichiers: total.fichiers,
      liens: partageable && poussee ? liensDeBranche(web, branche, defaut, poussee) : null,
      illisible: false
    }
  } catch (erreur) {
    // Une copie en échec (dossier retiré à l'instant, index verrouillé) ne cache pas les autres.
    console.error(`Changements : copie « ${copie.chemin} » non lue`, erreur)
    return {
      ...commun,
      ajouts: 0,
      suppressions: 0,
      nombreFichiers: 0,
      liens: null,
      illisible: true
    }
  }
}

async function lireCopies(cheminProjet: string): Promise<CopieDuProjet[]> {
  let copies: CopieDeTravail[]
  try {
    copies = await copiesDuDepot(cheminProjet)
  } catch (erreur) {
    // Repli réel : le projet n'est pas dans Git. Toute autre panne de Git remonte au panneau.
    if (estHorsGit(cheminProjet)) return []
    throw new Error("Git n'a pas répondu : les changements du projet ne peuvent pas être lus.", {
      cause: erreur
    })
  }
  const [defaut, web] = await Promise.all([
    branchePrincipale(cheminProjet, copies[0].branche),
    adresseWeb(cheminProjet)
  ])
  return Promise.all(copies.map((copie, index) => decrireCopie(copie, index === 0, defaut, web)))
}

/** Vrai si aucun dossier `.git` n'existe du projet à la racine du disque. */
function estHorsGit(cheminProjet: string): boolean {
  for (let dossier = resolve(cheminProjet); ; dossier = dirname(dossier)) {
    if (existsSync(join(dossier, '.git'))) return false
    if (dirname(dossier) === dossier) return true
  }
}

/** La copie que la fenêtre désigne, avec la branche principale du dépôt. Seules les copies du dépôt
 *  du projet sont admises : la fenêtre ne choisit pas un dossier libre. */
export async function copieDuProjet(
  projetId: string,
  dossier: string
): Promise<{ copie: CopieDeTravail; principale: boolean; defaut: string }> {
  const projet = projetParId(projetId)
  if (!projet) throw new Error("Ce projet n'existe plus.")
  const copies = await copiesDuDepot(projet.chemin)
  const index = copies.findIndex((copie) => normaliser(copie.chemin) === normaliser(dossier))
  if (index < 0) throw new Error("Ce dossier n'est pas une copie de travail du projet.")
  return {
    copie: copies[index],
    principale: index === 0,
    defaut: await branchePrincipale(projet.chemin, copies[0].branche)
  }
}

/** Lectures en cours, par projet : deux demandes simultanées (panneau et menu du fil) partagent
 *  le même passage de Git. */
const lecturesEnCours = new Map<string, Promise<CopieDuProjet[]>>()

export const serviceChangements: Api['changements'] = {
  async copies(projetId) {
    const projet = projetParId(projetId)
    if (!projet) return []
    const enCours = lecturesEnCours.get(projet.id)
    if (enCours) return enCours
    const lecture = lireCopies(projet.chemin).finally(() => lecturesEnCours.delete(projet.id))
    lecturesEnCours.set(projet.id, lecture)
    return lecture
  },

  async lire(projetId, dossier) {
    const { copie, principale, defaut } = await copieDuProjet(projetId, dossier)
    return diffDe(copie.chemin, await baseDe(copie.chemin, principale, defaut))
  }
}
