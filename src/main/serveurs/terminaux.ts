import type { OuvertureTerminalDistant, TerminalDistant } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { COLONNES_PAR_DEFAUT, LIGNES_PAR_DEFAUT } from '../terminal/regles'
import {
  oublierTerminal,
  serviceTerminal,
  suivreTerminal,
  verifierPlacePourUnTerminal
} from '../terminal/terminal'
import { dechiffrerMotDePasse, trouverServeur } from './coffre'
import { ErreurEmpreinte, ErreurServeur } from './erreurs'
import { ouvrirShell } from './terminal-distant'

// Les terminaux que l'utilisateur a ouverts sur ses serveurs. Ils vivent dans le moteur : quitter la
// page Serveurs ne les ferme pas. Aucun outil d'agent n'y mène, et cela doit rester ainsi. Le mot de
// passe est lu ici et ne va jamais vers la fenêtre.

const ouverts = new Map<string, TerminalDistant>()

export function terminauxDistants(): TerminalDistant[] {
  return [...ouverts.values()]
}

function annoncer(): void {
  diffuser({ type: 'terminaux_distants_modifies', terminaux: terminauxDistants() })
}

export async function ouvrirTerminalDistant(
  serveurId: string,
  compteId: string
): Promise<OuvertureTerminalDistant> {
  const serveur = trouverServeur(serveurId)
  const compte = serveur?.comptes.find((c) => c.id === compteId)
  if (!serveur || !compte) {
    return {
      terminal: null,
      message: "Le compte du serveur n'existe plus.",
      empreinteAReconnaitre: null
    }
  }
  verifierPlacePourUnTerminal()
  try {
    const shell = await ouvrirShell(
      serveur,
      {
        utilisateur: compte.utilisateur,
        motDePasse: dechiffrerMotDePasse(serveur.id, compte.id)
      },
      { colonnes: COLONNES_PAR_DEFAUT, lignes: LIGNES_PAR_DEFAUT }
    )
    const { id } = suivreTerminal(shell, {
      dossier: '',
      garderSiFini: true,
      surFin({ demandee }) {
        const terminal = ouverts.get(id)
        if (!terminal) return
        if (demandee) ouverts.delete(id)
        else ouverts.set(id, { ...terminal, termine: true })
        annoncer()
      }
    })
    const terminal: TerminalDistant = {
      id,
      serveurId: serveur.id,
      compteId: compte.id,
      serveur: serveur.nom,
      compte: compte.utilisateur,
      termine: false
    }
    ouverts.set(id, terminal)
    annoncer()
    return { terminal }
  } catch (erreur) {
    if (!(erreur instanceof ErreurServeur)) throw erreur
    return {
      terminal: null,
      message: erreur.message,
      empreinteAReconnaitre: erreur instanceof ErreurEmpreinte ? erreur.empreinte : null
    }
  }
}

export async function fermerTerminalDistant(terminalId: string): Promise<void> {
  if (!ouverts.delete(terminalId)) return
  annoncer()
  await serviceTerminal.fermer(terminalId)
  oublierTerminal(terminalId)
}
