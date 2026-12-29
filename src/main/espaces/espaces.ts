import { randomUUID } from 'crypto'
import type { Api, Espace, OutilEspace } from '@shared/contrat'
import { sortirLesFilsDe } from '../fils/registre'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { projetParId } from '../projets/registre'
import { validerEspace } from './regles'

// Les espaces d'un projet : un groupe de fils, sa couleur dans la colonne, et l'outil que le
// panneau de droite ouvre avec eux.

function fichierEspaces(): string {
  return cheminDonnees('espaces.json')
}

function lister(): Espace[] {
  return lireJson<Espace[]>(fichierEspaces(), [])
}

function ecrire(espaces: Espace[]): void {
  ecrireJson(fichierEspaces(), espaces)
  diffuser({ type: 'espaces_modifies', espaces })
}

export function espaceParId(espaceId: string): Espace | undefined {
  return lister().find((espace) => espace.id === espaceId)
}

/** Les fils partent avec le projet : ils n'ont pas à en être sortis. */
export function supprimerEspacesDuProjet(projetId: string): void {
  const espaces = lister()
  const restants = espaces.filter((espace) => espace.projetId !== projetId)
  if (restants.length < espaces.length) ecrire(restants)
}

export const serviceEspaces: Api['espaces'] = {
  async lister() {
    return lister()
  },
  async enregistrer(saisie) {
    if (!projetParId(saisie.projetId)) {
      throw new Error("Ce projet n'est plus importé dans l'application.")
    }
    const espaces = lister()
    const valide = validerEspace(saisie, espaces)
    if (!valide.valide) throw new Error(valide.erreur)
    const existant = espaces.find(({ id }) => id === saisie.id)
    if (saisie.id && existant?.projetId !== saisie.projetId) {
      throw new Error("Cet espace n'existe plus.")
    }
    const espace: Espace = { id: existant?.id ?? randomUUID(), ...valide.espace }
    ecrire(
      existant
        ? espaces.map((autre) => (autre === existant ? espace : autre))
        : [...espaces, espace]
    )
    return espace
  },
  async supprimer(espaceId) {
    sortirLesFilsDe(espaceId)
    ecrire(lister().filter((espace) => espace.id !== espaceId))
  }
}

const CONSIGNES: Partial<Record<OutilEspace, string>> = {
  page: `L'utilisateur a, à droite du fil, une page où tu lui montres tes propositions. Pour toute question d'aspect, ne décris pas : écris une page HTML autonome dans le dossier \`maquettes/\` du projet (ou celui qu'il a déjà pour cela), aux couleurs et aux polices du projet, puis affiche-la avec \`afficher_page\`. Plusieurs pistes tiennent dans une même page, chacune avec sa lettre, pour qu'il réponde « la B ». À chaque retour, corrige le fichier et affiche-le de nouveau. Une maquette n'entre dans un commit que s'il la garde.`,
  navigateur: `L'utilisateur a, à droite du fil, le navigateur que tu conduis. Après un changement qui se voit, ouvre la page concernée avec \`naviguer\` et vérifie-la avant de dire que c'est fait.`,
  terminal: `L'utilisateur a, à droite du fil, son terminal et la sortie de ce que lance le bouton Run. Tu ne vois ni l'un ni l'autre : ce qu'il doit lancer lui-même se donne en commandes prêtes à coller, une par bloc.`
}

/** Ce que l'agent apprend de l'espace où il travaille ; `null` s'il n'y a rien à lui en dire. */
export function consigneDeLEspace(espaceId: string | undefined): string | null {
  const espace = espaceId ? espaceParId(espaceId) : undefined
  const consigne = espace?.outil ? CONSIGNES[espace.outil] : undefined
  return espace && consigne ? `# Espace « ${espace.nom} »\n${consigne}` : null
}
