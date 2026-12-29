import type { EtatDepot } from '@shared/contrat'
import { adresseWebDuDepot } from '../changements/liens'
import type { CopieDeTravail } from '../missions/fichiers-touches'
import { filtresDu, git } from '../missions/fichiers-touches-acces'
import { forgeDe, type Forge } from './forge'
import { listerJetons } from './jetons'
import { estBranchePrincipale, lireFichiers } from './regles'

// Où en est une copie de travail, lu par Git seul, sans réseau et sans rien exécuter que le dépôt
// configure.

export interface EtatLu {
  etat: EtatDepot
  forge: Forge | null
}

/** La sortie d'une commande dont l'échec veut dire « il n'y en a pas » : référence ou dépôt distant
 *  absent. Git le dit par un code de sortie ; toute autre panne remonte. */
async function siPresent(dossier: string, args: readonly string[]): Promise<string | null> {
  try {
    return (await git(dossier, args)).trim()
  } catch (erreur) {
    if (typeof (erreur as { code?: unknown }).code === 'number') return null
    throw erreur
  }
}

function commitDe(dossier: string, reference: string): Promise<string | null> {
  return siPresent(dossier, ['rev-parse', '--verify', '--quiet', reference])
}

async function compterCommits(dossier: string, bornes: readonly string[]): Promise<number> {
  return Number((await git(dossier, ['rev-list', '--count', ...bornes, '--'])).trim())
}

async function fichiersDe(dossier: string): Promise<EtatDepot['fichiers']> {
  const filtres = await filtresDu(dossier)
  const [suivis, nonSuivis] = await Promise.all([
    git(
      dossier,
      ['diff', '--name-status', '-z', '-M', '--no-ext-diff', '--no-textconv', 'HEAD', '--'],
      filtres
    ),
    git(dossier, ['ls-files', '--others', '--exclude-standard', '-z'], filtres)
  ])
  return lireFichiers(suivis, nonSuivis.split('\0').filter(Boolean))
}

export async function lireEtat(
  { chemin: dossier, branche }: CopieDeTravail,
  principale: string
): Promise<EtatLu> {
  const vide: EtatDepot = {
    empechement: null,
    branche,
    principale,
    surPrincipale: branche !== null && estBranchePrincipale(branche, principale),
    commit: '',
    titreDuCommit: '',
    fichiers: [],
    distant: false,
    poussee: false,
    commitsAPousser: 0,
    commitsARecuperer: 0,
    commitsEnAvance: 0,
    hebergement: null
  }
  const empeche = (empechement: string): EtatLu => ({
    etat: { ...vide, empechement },
    forge: null
  })

  const [prefixe, dernier, origine] = await Promise.all([
    git(dossier, ['rev-parse', '--show-prefix']),
    siPresent(dossier, ['log', '-1', '--format=%H%n%s']),
    siPresent(dossier, ['remote', 'get-url', 'origin'])
  ])
  if (prefixe.trim() !== '') {
    return empeche(
      "Le projet n'est qu'un dossier d'un dépôt plus grand : commitez depuis le terminal."
    )
  }
  if (dernier === null) {
    return empeche("Ce dépôt n'a pas encore de commit : faites le premier depuis le terminal.")
  }
  if (branche === null) {
    return empeche("Cette copie n'est sur aucune branche : placez-la d'abord sur une branche.")
  }

  const [commit, titreDuCommit = ''] = dernier.split(/\r?\n/)
  const [fichiers, distante, principaleDistante, principaleLocale] = await Promise.all([
    fichiersDe(dossier),
    commitDe(dossier, `refs/remotes/origin/${branche}`),
    commitDe(dossier, `refs/remotes/origin/${principale}`),
    commitDe(dossier, `refs/heads/${principale}`)
  ])
  const depart = principaleDistante ?? principaleLocale
  const [commitsAPousser, commitsARecuperer, commitsEnAvance] = await Promise.all([
    compterCommits(
      dossier,
      distante ? ['HEAD', `^${distante}`] : ['HEAD', '--not', '--remotes=origin']
    ),
    distante ? compterCommits(dossier, [distante, '^HEAD']) : 0,
    compterCommits(dossier, depart ? ['HEAD', `^${depart}`] : ['HEAD'])
  ])

  const web = origine === null ? null : adresseWebDuDepot(origine)
  const forge = web === null ? null : forgeDe(web)
  return {
    forge,
    etat: {
      ...vide,
      commit,
      titreDuCommit,
      fichiers,
      distant: origine !== null,
      poussee: distante !== null,
      commitsAPousser,
      commitsARecuperer,
      commitsEnAvance,
      hebergement: forge && {
        hebergeur: forge.hebergeur,
        site: forge.site,
        depot: forge.depot,
        jeton: listerJetons().some(({ site }) => site === forge.site)
      }
    }
  }
}

/** Git peut envoyer ailleurs qu'il ne lit (`pushurl`, `pushInsteadOf`) : l'adresse d'envoi si elle
 *  n'est pas celle du dépôt affiché, sinon `null`. */
export async function envoiAilleurs(dossier: string): Promise<string | null> {
  // Lu en https et envoyé en SSH, c'est le même dépôt : le port et le protocole ne comptent pas.
  const depotDe = (adresse: string): string => {
    const page = adresseWebDuDepot(adresse)
    if (page === null) return adresse
    const { hostname, pathname } = new URL(page)
    return hostname + pathname
  }
  const adresses = async (...options: string[]): Promise<string[]> =>
    (await git(dossier, ['remote', 'get-url', ...options, 'origin'])).split(/\r?\n/).filter(Boolean)
  const [[lecture], envois] = await Promise.all([adresses(), adresses('--push', '--all')])
  return envois.find((envoi) => depotDe(envoi) !== depotDe(lecture)) ?? null
}

/** Vrai si la copie est encore sur la branche et le commit lus : un agent a pu commiter ou changer
 *  de branche pendant le contrôle des secrets. */
export async function estInchangee(dossier: string, etat: EtatDepot): Promise<boolean> {
  const [commit, branche] = await Promise.all([
    commitDe(dossier, 'HEAD'),
    siPresent(dossier, ['symbolic-ref', '--quiet', 'HEAD'])
  ])
  return commit === etat.commit && branche === `refs/heads/${etat.branche}`
}
