import { existsSync, readdirSync, statSync } from 'fs'
import { mkdir, rm } from 'fs/promises'
import { homedir, tmpdir } from 'os'
import { dirname, join, parse, resolve } from 'path'
import type { ResultatClonage } from '@shared/contrat'
import { agirAvecGit, type SortieGit } from '../depot/git'
import { cleDeDossier, listerProjets } from './registre'
import { lireLienDeDepot } from './lien'

// Récupérer un dépôt par son lien, avec le Git du poste et l'authentification qu'il connaît déjà.

const DELAI_CLONAGE_MS = 10 * 60_000

/** Le dossier qui contient déjà le plus de projets importés. */
export function dossierDesClones(): string {
  const compte = new Map<string, { dossier: string; nombre: number }>()
  for (const { chemin } of listerProjets()) {
    const dossier = dirname(resolve(chemin))
    const cle = cleDeDossier(dossier)
    if (dossier === parse(dossier).root || cle.startsWith(cleDeDossier(tmpdir()))) continue
    if (!existsSync(dossier)) continue
    compte.set(cle, { dossier, nombre: (compte.get(cle)?.nombre ?? 0) + 1 })
  }
  const [premier] = [...compte.values()].sort((a, b) => b.nombre - a.nombre)
  return premier?.dossier ?? homedir()
}

/** Clonages en cours, par dossier : un second effacerait le premier en échouant. */
const enCours = new Set<string>()

/** Clone le dépôt et rend son dossier ; un refus de Git est une valeur. */
export async function clonerDepot(
  lien: string,
  dossierParent: string
): Promise<{ reussi: true; dossier: string } | Extract<ResultatClonage, { reussi: false }>> {
  if (typeof lien !== 'string' || typeof dossierParent !== 'string') {
    throw new Error("L'appel reçu de la fenêtre est mal formé.")
  }
  const { adresse, nom } = lireLienDeDepot(lien)
  const parent = resolve(dossierParent)
  if (!statSync(parent, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`Le dossier « ${parent} » n'existe pas.`)
  }
  const dossier = join(parent, nom)
  const cle = cleDeDossier(dossier)
  if (enCours.has(cle)) throw new Error(`« ${nom} » est déjà en cours de récupération.`)
  const dejaLa = existsSync(dossier)
  if (dejaLa && (!statSync(dossier).isDirectory() || readdirSync(dossier).length > 0)) {
    return {
      reussi: false,
      message: `« ${dossier} » existe déjà : importez ce dossier, ou choisissez un autre emplacement.`,
      detail: null
    }
  }
  enCours.add(cle)
  try {
    const sortie = await lancerGit(parent, adresse, dossier)
    if (sortie.reussi) return { reussi: true, dossier }
    // Un clonage arrêté laisse un dépôt incomplet, que rien ne distinguerait d'un vrai.
    // `rmSync` échoue sous Windows sur les objets de Git, écrits en lecture seule.
    await rm(dossier, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    if (dejaLa) await mkdir(dossier)
    return {
      reussi: false,
      message: sortie.expire
        ? `Git n'avait pas fini après ${DELAI_CLONAGE_MS / 60_000} min : il a été arrêté.`
        : "Git n'a pas pu récupérer ce dépôt : vérifiez le lien et votre accès au site.",
      detail: sortie.detail
    }
  } finally {
    enCours.delete(cle)
  }
}

async function lancerGit(parent: string, adresse: string, dossier: string): Promise<SortieGit> {
  try {
    return await agirAvecGit(parent, ['clone', '--', adresse, dossier], DELAI_CLONAGE_MS)
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error("Git n'est pas installé sur ce poste.", { cause: erreur })
    }
    throw erreur
  }
}
