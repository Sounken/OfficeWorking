import type { Agent } from '@shared/contrat'
import { identifiantDepuisPrenom } from '@shared/identifiant-agent'

export type IdentifiantNouvelAgent = { id: string; erreur: null } | { id: null; erreur: string }

/** L'identifiant d'un agent à créer, ou ce qui l'empêche, en une phrase.
 *  Vérifié ici et non seulement par le moteur : `equipe.enregistrer` modifie l'agent dont
 *  l'identifiant existe déjà, si bien que « Jean_Luc » créé après « Jean-Luc » écraserait sa
 *  fiche sans erreur. Mêmes messages que l'outil de création du chef d'équipe. */
export function identifiantNouvelAgent(prenom: string, equipe: Agent[]): IdentifiantNouvelAgent {
  const saisi = prenom.trim()
  if (saisi === '') return { id: null, erreur: 'Le prénom est obligatoire.' }
  const id = identifiantDepuisPrenom(saisi)
  if (id === '') {
    return {
      id: null,
      erreur: `Le prénom « ${saisi} » ne donne aucun identifiant : il doit contenir des lettres latines.`
    }
  }
  const homonyme = equipe.find((membre) => membre.id === id)
  if (homonyme) {
    return {
      id: null,
      erreur: `L'identifiant « ${id} » est déjà celui de ${homonyme.nom} : choisissez un autre prénom.`
    }
  }
  return { id, erreur: null }
}
