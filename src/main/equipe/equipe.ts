import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'fs'
import { basename, join } from 'path'
import type { Agent, AgentDeDepart, Api, MiseAJourFiche } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import {
  composition,
  empreinteDeDepart,
  examinerEquipe,
  installationInterrompue,
  installationNeuve,
  SUIVI_VIDE,
  suiviApresAcceptation,
  suiviApresRefus,
  suiviEcartant,
  suiviValide,
  type FicheBrute,
  type SuiviDepart
} from './depart'
import { lireEquipe } from './chargement'
import { proposerComposition } from './discussion-composition'
import { etatsDesAgents } from './etats'
import { ecrireFiche, lireFiche, type RepriseDeDepart } from './fiche'
import { erreurAgent, erreurSuppression, normaliserAgent } from './validation'

// L'équipe de départ vit dans le dépôt (`equipe/`) et part dans le build du moteur : au premier
// lancement, le chef y est copié seul et l'utilisateur choisit le reste (`composerEquipe`) ; une
// installation d'avant ce choix garde son équipe. Chaque fiche installée est ensuite
// modifiable. Une fiche jamais modifiée suit l'équipe de départ à chaque démarrage ; une fiche
// modifiée, ou un nouvel agent, attend l'accord de l'utilisateur (`depart.ts`). Les fiches sont relues à chaque appel : quelques petits fichiers, et une fiche
// retouchée à la main est prise en compte sans relancer l'application.
const EQUIPE_DE_DEPART = import.meta.glob<string>('../../../equipe/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
})

function dossierEquipe(): string {
  const dossier = cheminDonnees('equipe')
  mkdirSync(dossier, { recursive: true })
  return dossier
}

function fichiersDesFiches(dossier: string): string[] {
  return readdirSync(dossier).filter((fichier) => fichier.toLowerCase().endsWith('.md'))
}

function fichesDeDepart(): FicheBrute[] {
  return Object.entries(EQUIPE_DE_DEPART).map(([chemin, contenu]) => ({
    id: basename(chemin, '.md'),
    contenu
  }))
}

function fichesInstallees(dossier: string): FicheBrute[] {
  return fichiersDesFiches(dossier).map((fichier) => ({
    id: basename(fichier, '.md'),
    contenu: readFileSync(join(dossier, fichier), 'utf8')
  }))
}

/** Écriture par renommage : une coupure ne laisse jamais une fiche tronquée. */
function ecrireFichier(dossier: string, agentId: string, contenu: string): void {
  const fichier = join(dossier, `${agentId}.md`)
  writeFileSync(`${fichier}.tmp`, contenu, 'utf8')
  renameSync(`${fichier}.tmp`, fichier)
}

function cheminSuivi(): string {
  return cheminDonnees('equipe-depart.json')
}

/** Un suivi illisible est remplacé par un suivi vide : aucune fiche n'est plus réputée intacte,
 *  donc aucune n'est remplacée sans l'accord de l'utilisateur. */
function lireSuivi(): SuiviDepart {
  let brut: unknown
  try {
    brut = lireJson<unknown>(cheminSuivi(), SUIVI_VIDE)
  } catch (erreur) {
    console.error("Suivi de l'équipe de départ illisible, repris à vide :", erreur)
    return SUIVI_VIDE
  }
  const suivi = suiviValide(brut)
  if (suivi === null) console.error("Suivi de l'équipe de départ mal formé, repris à vide.")
  return suivi ?? SUIVI_VIDE
}

/** Installation neuve : le chef seul ; l'utilisateur choisit le reste (`composerEquipe`). Le
 *  suivi d'abord : une coupure avant la fiche laisse un dossier vide, réinstallé au démarrage
 *  suivant ; l'inverse laisserait un chef sans suivi, pris pour une installation ancienne. */
function installerEquipeDeDepart(dossier: string): void {
  const fiches = fichesDeDepart()
  if (fiches.length === 0) throw new Error("L'équipe de départ est absente de l'application.")
  const installation = installationNeuve(fiches)
  ecrireJson(cheminSuivi(), installation.suivi)
  for (const fiche of installation.aEcrire) ecrireFichier(dossier, fiche.id, fiche.contenu)
}

/** Dossier vide, ou installation neuve coupée avant le suivi par une version antérieure. Un suivi
 *  présent, même illisible, n'est jamais repris : seule son absence signale la coupure. */
function installationAFaire(dossier: string): boolean {
  if (fichiersDesFiches(dossier).length === 0) return true
  return (
    !existsSync(cheminSuivi()) &&
    installationInterrompue(fichesInstallees(dossier), fichesDeDepart())
  )
}

export function equipeAComposer(): boolean {
  dossierEquipeInstallee()
  return lireSuivi().aComposer === true
}

/** Le dossier de l'équipe, installé s'il est vide ou si son installation a été coupée. */
function dossierEquipeInstallee(): string {
  const dossier = dossierEquipe()
  if (installationAFaire(dossier)) installerEquipeDeDepart(dossier)
  return dossier
}

export function listerEquipeDeDepart(): AgentDeDepart[] {
  return fichesDeDepart()
    .map((fiche) => lireFiche(`${fiche.id}.md`, fiche.contenu))
    .sort(ordreDeLEquipe)
    .map(({ id, nom, role, description, teinte, estChef }) => ({
      id,
      nom,
      role,
      description,
      teinte,
      estChef
    }))
}

/** Réservé à l'utilisateur : aucun outil d'agent n'y mène. */
export function composerEquipe(agentIds: string[]): Agent[] {
  const dossier = dossierEquipeInstallee()
  const installees = fichesInstallees(dossier).map((fiche) => fiche.id)
  const installation = composition(fichesDeDepart(), installees, lireSuivi(), agentIds)
  for (const fiche of installation.aEcrire) ecrireFichier(dossier, fiche.id, fiche.contenu)
  ecrireJson(cheminSuivi(), installation.suivi)
  annoncerEquipe()
  return listerEquipe()
}

/** Au démarrage : une fiche jamais modifiée prend la version de départ de cette version de
 *  l'application ; les autres attendent la décision de l'utilisateur (`misesAJourDeLEquipe`). */
export function synchroniserEquipeDeDepart(): void {
  const dossier = dossierEquipe()
  if (installationAFaire(dossier)) {
    installerEquipeDeDepart(dossier)
    return
  }
  const examen = examinerEquipe(fichesInstallees(dossier), fichesDeDepart(), lireSuivi())
  for (const fiche of examen.aEcrire) ecrireFichier(dossier, fiche.id, fiche.contenu)
  ecrireJson(cheminSuivi(), examen.suivi)
  if (examen.aEcrire.length > 0) annoncerEquipe()
}

export function misesAJourDeLEquipe(): MiseAJourFiche[] {
  return examinerEquipe(fichesInstallees(dossierEquipe()), fichesDeDepart(), lireSuivi())
    .propositions
}

function propositionPour(agentId: string): { proposition: MiseAJourFiche; depart: FicheBrute } {
  const proposition = misesAJourDeLEquipe().find((attente) => attente.agentId === agentId)
  const depart = fichesDeDepart().find((fiche) => fiche.id === agentId)
  if (!proposition || !depart) {
    throw new Error("Aucune mise à jour de l'équipe de départ n'est proposée pour cet agent.")
  }
  return { proposition, depart }
}

/** Réservé à l'utilisateur : aucun outil d'agent n'y mène. */
export function accepterMiseAJour(agentId: string): MiseAJourFiche[] {
  const { depart } = propositionPour(agentId)
  const agent = lireFiche(`${depart.id}.md`, depart.contenu)
  const erreur = erreurAgent(agent, listerEquipe())
  if (erreur) throw new Error(erreur)
  ecrireFichier(dossierEquipe(), depart.id, depart.contenu)
  ecrireJson(cheminSuivi(), suiviApresAcceptation(lireSuivi(), agentId, empreinteDeDepart(depart)))
  annoncerEquipe()
  return misesAJourDeLEquipe()
}

export function refuserMiseAJour(agentId: string): MiseAJourFiche[] {
  const { proposition, depart } = propositionPour(agentId)
  ecrireJson(
    cheminSuivi(),
    suiviApresRefus(lireSuivi(), proposition.nature, agentId, empreinteDeDepart(depart))
  )
  return misesAJourDeLEquipe()
}

/** Le chef d'abord, puis l'équipe par prénom. */
function ordreDeLEquipe(a: Agent, b: Agent): number {
  if (a.estChef !== b.estChef) return a.estChef ? -1 : 1
  return a.nom.localeCompare(b.nom, 'fr')
}

/** Les skills et la lecture seule de chaque agent de départ, par identifiant : une fiche installée
 *  avant ces clés les reprend (le dossier de données n'est pas réécrit à chaque version). */
function reprisesDeDepart(): Map<string, RepriseDeDepart> {
  return new Map(
    Object.entries(EQUIPE_DE_DEPART).map(([chemin, contenu]) => {
      const agent = lireFiche(basename(chemin), contenu)
      return [agent.id, { skills: agent.skills, lectureSeule: agent.lectureSeule }]
    })
  )
}

/** Ce qui a déjà été écrit au journal : l'équipe est relue à chaque appel, le journal ne
 *  répète pas le même message à chaque fois. */
const dejaSignales = new Set<string>()

function signalerUneFois(message: string): void {
  if (dejaSignales.has(message)) return
  dejaSignales.add(message)
  console.error(message)
}

export function listerEquipe(): Agent[] {
  const dossier = dossierEquipeInstallee()
  const departs = reprisesDeDepart()
  const { agents, ecartees } = lireEquipe(
    fichiersDesFiches(dossier).map((fichier) => ({
      fichier,
      contenu: readFileSync(join(dossier, fichier), 'utf8'),
      depart: departs.get(basename(fichier, '.md'))
    }))
  )
  for (const { fichier, erreur } of ecartees) {
    signalerUneFois(`Fiche d'agent écartée (« ${fichier} ») : ${erreur}`)
  }
  for (const avertissement of agents.flatMap((agent) => agent.avertissements ?? [])) {
    signalerUneFois(`Fiche d'agent : ${avertissement}`)
  }
  return agents.sort(ordreDeLEquipe)
}

export function agentParId(agentId: string): Agent | undefined {
  return listerEquipe().find((agent) => agent.id === agentId)
}

export function chefDEquipe(): Agent {
  const chef = listerEquipe().find((agent) => agent.estChef)
  if (!chef)
    throw new Error("L'équipe n'a pas de chef d'équipe : une fiche doit porter « chef: true ».")
  return chef
}

function annoncerEquipe(): void {
  diffuser({ type: 'equipe_modifiee', equipe: listerEquipe() })
}

/** Crée l'agent si son identifiant est inconnu, le modifie sinon. */
export function enregistrerAgent(saisie: Agent): Agent {
  const agent = normaliserAgent(saisie)
  const erreur = erreurAgent(agent, listerEquipe())
  if (erreur) throw new Error(erreur)
  ecrireFichier(dossierEquipe(), agent.id, ecrireFiche(agent))
  annoncerEquipe()
  return agent
}

export function supprimerAgent(agentId: string): void {
  const erreur = erreurSuppression(agentId, listerEquipe())
  if (erreur) throw new Error(erreur)
  rmSync(join(dossierEquipe(), `${agentId}.md`))
  if (fichesDeDepart().some((fiche) => fiche.id === agentId)) {
    ecrireJson(cheminSuivi(), suiviEcartant(lireSuivi(), agentId))
  }
  annoncerEquipe()
}

export const serviceEquipe: Api['equipe'] = {
  async lister() {
    return listerEquipe()
  },
  async enregistrer(agent) {
    return enregistrerAgent(agent)
  },
  async supprimer(agentId) {
    supprimerAgent(agentId)
  },
  async etats() {
    return etatsDesAgents(listerEquipe().map((agent) => agent.id))
  },
  async misesAJour() {
    return misesAJourDeLEquipe()
  },
  async accepterMiseAJour(agentId) {
    return accepterMiseAJour(identifiantRecu(agentId))
  },
  async refuserMiseAJour(agentId) {
    return refuserMiseAJour(identifiantRecu(agentId))
  },
  async aComposer() {
    return equipeAComposer()
  },
  async depart() {
    return listerEquipeDeDepart()
  },
  async proposerComposition(echanges) {
    if (!equipeAComposer()) throw new Error("L'équipe est déjà composée.")
    return proposerComposition(chefDEquipe(), listerEquipeDeDepart(), echanges)
  },
  async composer(agentIds) {
    return composerEquipe(identifiantsRecus(agentIds))
  }
}

/** La liste vient de la fenêtre : des chaînes, sans doublon ; `composition` vérifie qu'elles
 *  sont toutes dans l'équipe de départ avant d'en faire des noms de fichiers. */
function identifiantsRecus(agentIds: unknown): string[] {
  if (!Array.isArray(agentIds) || !agentIds.every((id) => typeof id === 'string')) {
    throw new Error("Choix illisible : une liste d'identifiants est attendue.")
  }
  return [...new Set(agentIds)]
}

/** L'identifiant vient de la fenêtre : on le vérifie avant d'en faire un nom de fichier. */
function identifiantRecu(agentId: unknown): string {
  if (typeof agentId !== 'string' || !fichesDeDepart().some((fiche) => fiche.id === agentId)) {
    throw new Error("Cet agent n'est pas dans l'équipe de départ.")
  }
  return agentId
}
