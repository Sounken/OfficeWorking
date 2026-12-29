import { randomUUID } from 'crypto'
import type { Fil, TypeFil } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'

// La liste des fils et la session Claude Code de chaque fil direct, à part du service : la
// conduite des tours crée et lit des fils ici sans dépendre de `fils.ts`, qui la lance.

/** La session Claude Code de chaque fil direct est gardée à part des fils : l'interface n'en a
 *  pas l'usage, elle ne lui est jamais envoyée. */
interface DonneesFils {
  fils: Fil[]
  sessions: Record<string, string>
}

function fichierFils(): string {
  return cheminDonnees('fils.json')
}

function lireDonnees(): DonneesFils {
  return lireJson<DonneesFils>(fichierFils(), { fils: [], sessions: {} })
}

export function listerFils(): Fil[] {
  return lireDonnees().fils.sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
}

export function filParId(filId: string): Fil | undefined {
  return lireDonnees().fils.find((fil) => fil.id === filId)
}

export function sessionDuFil(filId: string): string | null {
  return lireDonnees().sessions[filId] ?? null
}

export function definirSessionDuFil(filId: string, sessionId: string): void {
  const donnees = lireDonnees()
  if (!donnees.fils.some((fil) => fil.id === filId)) {
    throw new Error(`Le fil ${filId} n'existe pas : sa session ne peut pas être enregistrée.`)
  }
  donnees.sessions[filId] = sessionId
  ecrireJson(fichierFils(), donnees)
}

/** Le fil oublie sa session Claude Code : le tour suivant repart d'un contexte vide. */
export function oublierSessionDuFil(filId: string): void {
  const donnees = lireDonnees()
  delete donnees.sessions[filId]
  ecrireJson(fichierFils(), donnees)
}

/** Enregistre le fil créé ou modifié, date la modification et l'annonce à l'interface. */
export function enregistrerFil(fil: Fil): Fil {
  const donnees = lireDonnees()
  const misAJour: Fil = { ...fil, modifieLe: new Date().toISOString() }
  const rang = donnees.fils.findIndex((existant) => existant.id === fil.id)
  if (rang === -1) donnees.fils.push(misAJour)
  else donnees.fils[rang] = misAJour
  ecrireJson(fichierFils(), donnees)
  diffuser({ type: 'fil_modifie', fil: misAJour })
  return misAJour
}

/** Change le fil et l'annonce à l'interface. La date de modification ne bouge pas : un fil renommé
 *  ou rangé garde sa place dans la liste, qui suit l'activité de la conversation. */
function changerSansDater(filId: string, changement: Partial<Fil>): Fil {
  const donnees = lireDonnees()
  const rang = donnees.fils.findIndex((fil) => fil.id === filId)
  const fil = donnees.fils[rang]
  if (!fil) throw new Error("Ce fil n'existe plus.")
  const change: Fil = { ...fil, ...changement }
  donnees.fils[rang] = change
  ecrireJson(fichierFils(), donnees)
  diffuser({ type: 'fil_modifie', fil: change })
  return change
}

export function renommerFil(filId: string, titre: string): Fil {
  return changerSansDater(filId, { titre })
}

/** Un tour déjà parti garde les droits de son départ. */
export function limiterFil(filId: string, limites: Pick<Fil, 'lectureSeule' | 'sansWeb'>): Fil {
  return changerSansDater(filId, limites)
}

export function rangerFil(filId: string, espaceId: string | undefined): Fil {
  return changerSansDater(filId, { espaceId })
}

/** Note que le fil attend l'utilisateur, ou qu'il a répondu. Sans effet sur un fil supprimé. */
export function noterAttente(filId: string, attend: boolean): void {
  const fil = filParId(filId)
  if (!fil || Boolean(fil.attendReponse) === attend) return
  changerSansDater(filId, { attendReponse: attend || undefined })
}

/** L'espace disparaît : ses fils reviennent à la racine du projet. */
export function sortirLesFilsDe(espaceId: string): void {
  for (const fil of listerFils()) {
    if (fil.espaceId === espaceId) rangerFil(fil.id, undefined)
  }
}

/** Retire le fil et sa session du registre, sans rien annoncer. */
export function retirerFil(filId: string): void {
  const donnees = lireDonnees()
  donnees.fils = donnees.fils.filter((fil) => fil.id !== filId)
  delete donnees.sessions[filId]
  ecrireJson(fichierFils(), donnees)
}

export function nouveauFil(
  type: TypeFil,
  projetId: string,
  titre: string,
  participants: string[],
  budgetTours: number
): Fil {
  const maintenant = new Date().toISOString()
  return {
    id: randomUUID(),
    type,
    projetId,
    titre,
    participants,
    budgetTours,
    creeLe: maintenant,
    modifieLe: maintenant
  }
}
