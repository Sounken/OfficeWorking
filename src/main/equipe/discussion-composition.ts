import { app } from 'electron'
import type { Agent, AgentDeDepart, Projet, PropositionComposition } from '@shared/contrat'
import { executerTour } from '../seance/seance'
import {
  consignesDeComposition,
  demandeDeComposition,
  echangesValides,
  outilsDeComposition,
  SERVEUR_COMPOSITION
} from './composition'

// Le tour du chef dans la discussion du premier lancement. Profil `moderation` : ni outil de
// Claude Code, ni réglage du poste, ni fichier lu ; seul `proposer_equipe`, qui n'écrit rien.

/** Aucun projet n'existe encore : la séance s'ouvre dans le dossier de l'utilisateur, qu'elle
 *  ne peut pas lire (aucun outil). L'identifiant range sa consommation à part. */
function lieuDuPremierLancement(): Projet {
  return {
    id: 'premier-lancement',
    nom: 'Premier lancement',
    chemin: app.getPath('home'),
    ajouteLe: new Date().toISOString()
  }
}

let enCours = false

export async function proposerComposition(
  chef: Agent,
  departs: AgentDeDepart[],
  entree: unknown
): Promise<PropositionComposition> {
  const echanges = echangesValides(entree)
  if (enCours) throw new Error("Le chef d'équipe répond déjà : attends sa réponse.")
  enCours = true
  try {
    const outils = outilsDeComposition(departs)
    const resultat = await executerTour({
      agent: chef,
      equipe: [chef],
      projet: lieuDuPremierLancement(),
      profil: 'moderation',
      texte: demandeDeComposition(echanges),
      sessionClaudeId: null,
      filId: null,
      missionId: null,
      interfaceAutorisee: false,
      outils: { [SERVEUR_COMPOSITION]: outils.serveur },
      dossiersEnLecture: [],
      consignesDuTour: consignesDeComposition(departs),
      signal: new AbortController().signal,
      surTexte: () => undefined,
      surAction: () => undefined
    })
    if (resultat.etat !== 'termine') {
      throw new Error(resultat.erreur ?? "Le chef d'équipe n'a pas pu répondre : réessaie.")
    }
    const proposition = outils.proposition()
    if (proposition) {
      return {
        texte: proposition.explication,
        agentIds: proposition.agentIds,
        coutUsd: resultat.coutUsd
      }
    }
    const reponse = resultat.texte.trim()
    if (reponse === '') throw new Error("Le chef d'équipe n'a rien répondu : réessaie.")
    return { texte: reponse, agentIds: null, coutUsd: resultat.coutUsd }
  } finally {
    enCours = false
  }
}
