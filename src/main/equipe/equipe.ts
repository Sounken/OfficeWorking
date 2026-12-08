import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'fs'
import { basename, join } from 'path'
import type { Agent, Api } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees } from '../noyau/stockage'
import { etatsDesAgents } from './etats'
import { ecrireFiche, lireFiche, type RepriseDeDepart } from './fiche'
import { erreurAgent, erreurSuppression, normaliserAgent } from './validation'

// L'équipe de départ vit dans le dépôt (`equipe/`) et part dans le build du moteur : elle est
// copiée dans les données de l'application au premier lancement, puis chaque fiche y est
// modifiable. Les fiches sont relues à chaque appel : quelques petits fichiers, et une fiche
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

function installerEquipeDeDepart(dossier: string): void {
  const fiches = Object.entries(EQUIPE_DE_DEPART)
  if (fiches.length === 0) throw new Error("L'équipe de départ est absente de l'application.")
  for (const [chemin, contenu] of fiches) {
    writeFileSync(join(dossier, basename(chemin)), contenu, 'utf8')
  }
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

export function listerEquipe(): Agent[] {
  const dossier = dossierEquipe()
  if (fichiersDesFiches(dossier).length === 0) installerEquipeDeDepart(dossier)
  const departs = reprisesDeDepart()
  return fichiersDesFiches(dossier)
    .map((fichier) =>
      lireFiche(
        fichier,
        readFileSync(join(dossier, fichier), 'utf8'),
        departs.get(basename(fichier, '.md'))
      )
    )
    .sort(ordreDeLEquipe)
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
  // Écriture par renommage : une coupure ne laisse jamais une fiche tronquée.
  const fichier = join(dossierEquipe(), `${agent.id}.md`)
  writeFileSync(`${fichier}.tmp`, ecrireFiche(agent), 'utf8')
  renameSync(`${fichier}.tmp`, fichier)
  annoncerEquipe()
  return agent
}

export function supprimerAgent(agentId: string): void {
  const erreur = erreurSuppression(agentId, listerEquipe())
  if (erreur) throw new Error(erreur)
  rmSync(join(dossierEquipe(), `${agentId}.md`))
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
  }
}
