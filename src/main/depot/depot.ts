import {
  DESCRIPTION_PR_MAX,
  MESSAGE_COMMIT_MAX,
  TITRE_PR_MAX,
  type Api,
  type EtatDepot,
  type ResultatDepot
} from '@shared/contrat'
import { secretsDeLEnvoi, type EnvoiGit } from '../accords/garde-fous'
import { ACCES_GARDE_FOUS } from '../accords/garde-fous-acces'
import { copieDuProjet } from '../changements/changements'
import { envoiAilleurs, estInchangee, lireEtat, type EtatLu } from './etat'
import type { Forge } from './forge'
import { creerPr, fusionnerPr, lirePr, messageSansJeton, type BrancheDePr } from './forge-acces'
import { agirAvecGit, type SortieGit } from './git'
import { enregistrerJeton, listerJetons, supprimerJeton } from './jetons'
import { choisirFichiers, enPathspecs, nettoyerSortie, refusNomDeBranche } from './regles'

// Commiter, pousser, ouvrir une PR et la fusionner, au clic de l'utilisateur dans l'onglet
// « Changes ». Aucun outil d'agent n'y mène. Le contrôle des secrets est celui des agents
// (`accords/garde-fous.ts`) : s'il ne peut pas s'exécuter, rien ne part.

/** Les hooks d'un commit (vérification, tests) et l'authentification d'un push prennent du temps. */
const DELAI_COMMIT_MS = 10 * 60_000
const DELAI_PUSH_MS = 5 * 60_000
const DELAI_LOCAL_MS = 60_000

type Echec = Extract<ResultatDepot, { reussi: false }>
/** L'état lu d'une copie, et le dossier tel que Git le connaît. */
type Copie = EtatLu & { dossier: string }

function echec(message: string, detail: string | null = null): Echec {
  return { reussi: false, message, detail }
}

/** L'appel vient de la fenêtre : ses arguments sont vérifiés avant de servir. */
function exigerTextes(...valeurs: unknown[]): void {
  if (!valeurs.every((v) => typeof v === 'string' && !v.includes('\0'))) {
    throw new Error("L'appel reçu de la fenêtre est mal formé.")
  }
}

async function lireCopie(projetId: string, dossier: string): Promise<Copie> {
  exigerTextes(projetId, dossier)
  const { copie, defaut } = await copieDuProjet(projetId, dossier)
  return { ...(await lireEtat(copie, defaut)), dossier: copie.chemin }
}

/** Copies où une action est en cours : deux à la fois se disputeraient l'index de Git. */
const enCours = new Set<string>()

async function agir(
  projetId: string,
  dossier: string,
  action: (copie: Copie) => Promise<ResultatDepot>
): Promise<ResultatDepot> {
  const copie = await lireCopie(projetId, dossier)
  if (copie.etat.empechement !== null) return echec(copie.etat.empechement)
  if (enCours.has(copie.dossier)) return echec('Une action est déjà en cours sur cette copie.')
  enCours.add(copie.dossier)
  try {
    return await action(copie)
  } finally {
    enCours.delete(copie.dossier)
  }
}

function refusSurPrincipale({ surPrincipale, branche }: EtatDepot): Echec | null {
  return surPrincipale
    ? echec(`« ${branche} » est la branche principale : créez d'abord une branche.`)
    : null
}

/** Le même contrôle que pour un agent, sur le même contenu. `null` : rien trouvé, et la copie n'a
 *  pas bougé pendant ce temps. */
async function refusAvantEnvoi({ dossier, etat }: Copie, envoi: EnvoiGit): Promise<Echec | null> {
  const rien = envoi.push ? "Rien n'a été poussé." : "Rien n'a été commité."
  let secrets: string[]
  try {
    secrets = await secretsDeLEnvoi([dossier], envoi, ACCES_GARDE_FOUS)
  } catch (erreur) {
    // Un contrôle qui n'a pas pu s'exécuter n'est pas un succès : l'envoi est refusé, avec le motif.
    return echec(
      `Le contrôle des secrets n'a pas pu s'exécuter. ${rien}`,
      nettoyerSortie(erreur instanceof Error ? erreur.message : String(erreur))
    )
  }
  if (secrets.length > 0) {
    return echec(
      `Un secret est probable. ${rien} Retirez-le, ou faites ignorer le fichier par Git.`,
      secrets.slice(0, 20).join('\n')
    )
  }
  return (await estInchangee(dossier, etat))
    ? null
    : echec(`La copie a changé de commit ou de branche pendant le contrôle. ${rien}`)
}

/** Le refus de Git ou d'un hook, montré tel quel sous une phrase. */
function refusDeGit(
  sortie: Extract<SortieGit, { reussi: false }>,
  phrase: string,
  delaiMs: number
): Echec {
  return sortie.expire
    ? echec(`Git n'avait pas fini après ${delaiMs / 60_000} min : il a été arrêté.`, sortie.detail)
    : echec(phrase, sortie.detail)
}

async function commiter(
  copie: Copie,
  message: string,
  choisis: readonly string[]
): Promise<ResultatDepot> {
  const { dossier, etat } = copie
  const refus = refusSurPrincipale(etat)
  if (refus) return refus
  if (message === '') return echec('Écrivez le message du commit.')
  if (message.length > MESSAGE_COMMIT_MAX) {
    return echec(`Le message du commit dépasse ${MESSAGE_COMMIT_MAX} caractères.`)
  }
  const choix = choisirFichiers(choisis, etat.fichiers)
  if (!choix.accepte) return echec(choix.message)
  const { chemins, nonSuivis } = choix
  const refusEnvoi = await refusAvantEnvoi(copie, {
    commit: true,
    ajout: nonSuivis.length > 0,
    push: false
  })
  if (refusEnvoi) return refusEnvoi

  // `commit --only` prend les fichiers choisis tels qu'ils sont sur le disque et laisse le reste de
  // l'index à sa place. Il ne connaît un nouveau fichier qu'une fois annoncé (`add --intent-to-add`).
  if (nonSuivis.length > 0) {
    const ajout = await agirAvecGit(
      dossier,
      ['add', '--intent-to-add', ...enPathspecs(nonSuivis)],
      DELAI_LOCAL_MS
    )
    if (!ajout.reussi) return refusDeGit(ajout, "Git n'a pas pris ces fichiers.", DELAI_LOCAL_MS)
  }
  const commit = await agirAvecGit(
    dossier,
    ['commit', '--only', `--message=${message}`, ...enPathspecs(chemins)],
    DELAI_COMMIT_MS
  )
  if (commit.reussi) return { reussi: true, message: 'Commit fait.' }
  // Les nouveaux fichiers redeviennent non suivis : un commit refusé ne laisse pas de trace.
  if (nonSuivis.length > 0) {
    await agirAvecGit(dossier, ['reset', '--quiet', ...enPathspecs(nonSuivis)], DELAI_LOCAL_MS)
  }
  return refusDeGit(commit, 'Le commit a été refusé.', DELAI_COMMIT_MS)
}

const EN_RETARD =
  "Le dépôt distant a des commits que cette copie n'a pas : récupérez-les d'abord (git pull)."

async function pousser(copie: Copie): Promise<ResultatDepot> {
  const { dossier, etat } = copie
  const refus = refusSurPrincipale(etat)
  if (refus) return refus
  if (!etat.distant) return echec("Ce dépôt n'a pas de dépôt distant « origin ».")
  if (etat.commitsARecuperer > 0) return echec(EN_RETARD)
  if (etat.poussee && etat.commitsAPousser === 0) return echec("Il n'y a rien à pousser.")
  if (await envoiAilleurs(dossier)) {
    return echec(
      "Git enverrait la branche ailleurs que vers le dépôt affiché (« pushurl » dans sa configuration) : poussez depuis le terminal si c'est voulu."
    )
  }
  const refusEnvoi = await refusAvantEnvoi(copie, { commit: false, ajout: false, push: true })
  if (refusEnvoi) return refusEnvoi
  // Cette branche et rien d'autre : ni les étiquettes (`push.followTags`), ni une autre référence.
  const reference = `refs/heads/${etat.branche}`
  const push = await agirAvecGit(
    dossier,
    ['push', '--no-follow-tags', '--set-upstream', 'origin', `${reference}:${reference}`],
    DELAI_PUSH_MS
  )
  if (push.reussi) return { reussi: true, message: `Branche « ${etat.branche} » poussée.` }
  const enRetard = /\((?:fetch first|non-fast-forward)\)/.test(push.detail ?? '')
  return refusDeGit(push, enRetard ? EN_RETARD : 'Le push a été refusé.', DELAI_PUSH_MS)
}

type SiteAJour = { pret: true; forge: Forge; branche: BrancheDePr } | { pret: false; refus: Echec }

/** Le site du dépôt, si la branche y est telle qu'ici : une PR porte sur ce qui est poussé. */
function siteAJour({ etat, forge }: Copie): SiteAJour {
  const non = (refus: Echec): SiteAJour => ({ pret: false, refus })
  const principale = refusSurPrincipale(etat)
  if (principale) return non(principale)
  if (!forge || etat.branche === null) {
    return non(echec("L'adresse de « origin » n'est pas celle d'un site : pas de PR possible."))
  }
  if (!etat.poussee || etat.commitsAPousser > 0) return non(echec("Poussez d'abord la branche."))
  if (etat.commitsARecuperer > 0) return non(echec(EN_RETARD))
  if (!etat.hebergement?.jeton) return non(echec(messageSansJeton(forge)))
  const { branche, principale: base, commit } = etat
  return { pret: true, forge, branche: { branche, principale: base, commit } }
}

async function ouvrirPr(copie: Copie, titre: string, description: string): Promise<ResultatDepot> {
  if (titre === '') return echec('Écrivez le titre de la PR.')
  if (titre.length > TITRE_PR_MAX) {
    return echec(`Le titre de la PR dépasse ${TITRE_PR_MAX} caractères.`)
  }
  if (description.length > DESCRIPTION_PR_MAX) {
    return echec(`La description de la PR dépasse ${DESCRIPTION_PR_MAX} caractères.`)
  }
  const site = siteAJour(copie)
  return site.pret ? creerPr(site.forge, site.branche, titre, description) : site.refus
}

async function fusionner(copie: Copie, numero: number, commit: string): Promise<ResultatDepot> {
  const site = siteAJour(copie)
  if (!site.pret) return site.refus
  const lecture = await lirePr(site.forge, site.branche)
  if (!lecture.lue) return echec(lecture.message)
  const { pr } = lecture
  // L'utilisateur a confirmé une PR précise, à un commit précis : celui de cette copie.
  if (pr?.etat !== 'ouverte' || pr.numero !== numero) {
    return echec("Cette PR n'est plus ouverte sur le site.")
  }
  if (pr.commit !== commit || pr.commit !== copie.etat.commit) {
    return echec("La PR n'est plus au commit de cette copie : relisez-la avant de la fusionner.")
  }
  if (pr.fusionnable === 'non') {
    return echec("La PR n'est pas fusionnable pour l'instant.", pr.raison)
  }
  return fusionnerPr(site.forge, numero, commit)
}

export const serviceDepot: Api['depot'] = {
  async etat(projetId, dossier) {
    return (await lireCopie(projetId, dossier)).etat
  },

  async pr(projetId, dossier) {
    const { etat, forge } = await lireCopie(projetId, dossier)
    if (!forge || etat.branche === null || etat.surPrincipale || !etat.poussee) {
      return { lue: true, pr: null }
    }
    if (!etat.hebergement?.jeton) return { lue: false, message: messageSansJeton(forge) }
    const { branche, principale, commit } = etat
    return lirePr(forge, { branche, principale, commit })
  },

  async creerBranche(projetId, dossier, nom) {
    exigerTextes(nom)
    return agir(projetId, dossier, async (copie) => {
      const net = nom.trim()
      const refus = refusNomDeBranche(net, copie.etat.principale)
      if (refus) return echec(refus)
      const sortie = await agirAvecGit(copie.dossier, ['switch', '--create', net], DELAI_LOCAL_MS)
      return sortie.reussi
        ? { reussi: true, message: `Branche « ${net} » créée.` }
        : refusDeGit(sortie, "La branche n'a pas été créée.", DELAI_LOCAL_MS)
    })
  },

  async commiter(projetId, dossier, message, chemins) {
    if (!Array.isArray(chemins)) throw new Error("L'appel reçu de la fenêtre est mal formé.")
    exigerTextes(message, ...chemins)
    return agir(projetId, dossier, (copie) => commiter(copie, message.trim(), chemins))
  },

  pousser: (projetId, dossier) => agir(projetId, dossier, pousser),

  async ouvrirPr(projetId, dossier, titre, description) {
    exigerTextes(titre, description)
    return agir(projetId, dossier, (copie) => ouvrirPr(copie, titre.trim(), description.trim()))
  },

  async fusionner(projetId, dossier, numero, commit) {
    exigerTextes(commit)
    return agir(projetId, dossier, (copie) => fusionner(copie, numero, commit))
  },

  jetons: async () => listerJetons(),
  enregistrerJeton: async (saisie) => enregistrerJeton(saisie),
  supprimerJeton: async (site) => supprimerJeton(site)
}
