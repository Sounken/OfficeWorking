import { randomUUID } from 'crypto'
import { safeStorage } from 'electron'
import { z } from 'zod'
import type { ConnexionBase, SaisieConnexion } from '@shared/contrat'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { analyserAdresseServeur } from './adresse'
import { ErreurConnexion } from './erreurs'

// Connexions aux bases, dans le dossier de l'utilisateur. Le mot de passe est chiffré par
// Windows (safeStorage, lié à la session de l'utilisateur) : il ne sort d'ici que déchiffré pour
// ouvrir une connexion, jamais vers l'interface, un agent, un journal ou un message d'erreur.

/** Ce qui est écrit sur le disque : le mot de passe chiffré, encodé en base64. */
interface ConnexionChiffree extends ConnexionBase {
  motDePasseChiffre: string
}

const FICHIER = 'connexions.json'

/** La saisie vient de la fenêtre : elle est vérifiée avant toute lecture de ses champs. */
const schemaSaisie = z.object({
  id: z.string().optional(),
  nom: z.string(),
  serveur: z.string(),
  base: z.string().nullable(),
  utilisateur: z.string(),
  chiffrerEchange: z.boolean(),
  accepterCertificatInconnu: z.boolean(),
  motDePasse: z.string()
})

export function listerConnexions(): ConnexionBase[] {
  return lireConnexions().map(versPublique)
}

export function trouverConnexion(connexionId: string): ConnexionBase | null {
  const connexion = lireConnexions().find((c) => c.id === connexionId)
  return connexion === undefined ? null : versPublique(connexion)
}

/** Les agents désignent une connexion par son nom, sans tenir compte de la casse. */
export function trouverConnexionParNom(nom: string): ConnexionBase | null {
  const cle = cleDeNom(nom)
  const connexion = lireConnexions().find((c) => cleDeNom(c.nom) === cle)
  return connexion === undefined ? null : versPublique(connexion)
}

/** Crée la connexion si la saisie n'a pas d'identifiant, la modifie sinon. Un mot de passe vide
 *  lors d'une modification garde celui qui est enregistré. */
export function enregistrerConnexion(saisie: SaisieConnexion): ConnexionBase {
  const lue = schemaSaisie.safeParse(saisie)
  if (!lue.success) throw new Error('La saisie de connexion reçue de la fenêtre est mal formée.')
  const { id, motDePasse, chiffrerEchange, accepterCertificatInconnu } = lue.data

  const nom = lue.data.nom.trim()
  const serveur = lue.data.serveur.trim()
  const utilisateur = lue.data.utilisateur.trim()
  const base = lue.data.base?.trim() || null
  if (nom === '') throw new ErreurConnexion('Le nom de la connexion est obligatoire.')
  if (serveur === '') throw new ErreurConnexion('Le serveur est obligatoire.')
  if (analyserAdresseServeur(serveur) === null) {
    throw new ErreurConnexion(
      `L'adresse du serveur « ${serveur} » n'est pas valide : écrivez hote, hote\\instance ou hote,port.`
    )
  }
  if (utilisateur === '') throw new ErreurConnexion("L'utilisateur est obligatoire.")

  const connexions = lireConnexions()
  const existante = id === undefined ? undefined : connexions.find((c) => c.id === id)
  if (id !== undefined && existante === undefined) {
    throw new ErreurConnexion("La connexion à modifier n'existe plus.")
  }
  if (connexions.some((c) => c.id !== id && cleDeNom(c.nom) === cleDeNom(nom))) {
    throw new ErreurConnexion(`Une connexion porte déjà le nom « ${nom} ».`)
  }

  let motDePasseChiffre: string
  if (motDePasse !== '') {
    motDePasseChiffre = chiffrer(motDePasse)
  } else if (existante !== undefined) {
    motDePasseChiffre = existante.motDePasseChiffre
  } else {
    throw new ErreurConnexion('Le mot de passe est obligatoire pour une nouvelle connexion.')
  }

  const connexion: ConnexionChiffree = {
    id: existante?.id ?? randomUUID(),
    nom,
    serveur,
    base,
    utilisateur,
    chiffrerEchange,
    accepterCertificatInconnu,
    motDePasseChiffre
  }
  const autres = connexions.filter((c) => c.id !== connexion.id)
  ecrireJson(cheminFichier(), [...autres, connexion])
  return versPublique(connexion)
}

export function supprimerConnexion(connexionId: string): void {
  const connexions = lireConnexions()
  const restantes = connexions.filter((c) => c.id !== connexionId)
  if (restantes.length !== connexions.length) ecrireJson(cheminFichier(), restantes)
}

/** Réservé au dossier `connexions` : seule l'ouverture d'une connexion lit le mot de passe. */
export function dechiffrerMotDePasse(connexionId: string): string {
  const connexion = lireConnexions().find((c) => c.id === connexionId)
  if (connexion === undefined) throw new ErreurConnexion("La connexion n'existe plus.")
  if (!safeStorage.isEncryptionAvailable()) {
    throw new ErreurConnexion(
      "Le chiffrement de Windows n'est pas disponible : le mot de passe ne peut pas être lu."
    )
  }
  try {
    return safeStorage.decryptString(Buffer.from(connexion.motDePasseChiffre, 'base64'))
  } catch {
    // Fichier venu d'une autre session Windows ou d'un autre poste : seule une nouvelle saisie
    // répare, et l'erreur d'origine n'apprend rien de plus à l'utilisateur.
    throw new ErreurConnexion(
      `Le mot de passe de la connexion « ${connexion.nom} » ne peut pas être déchiffré sur ce poste : saisissez-le de nouveau.`
    )
  }
}

function chiffrer(motDePasse: string): string {
  // Jamais de repli en clair : sans chiffrement, la connexion n'est pas enregistrée.
  if (!safeStorage.isEncryptionAvailable()) {
    throw new ErreurConnexion(
      "Le chiffrement de Windows n'est pas disponible : la connexion n'est pas enregistrée."
    )
  }
  return safeStorage.encryptString(motDePasse).toString('base64')
}

/** Champ par champ, pour que le mot de passe chiffré ne suive jamais par mégarde. */
function versPublique(connexion: ConnexionChiffree): ConnexionBase {
  return {
    id: connexion.id,
    nom: connexion.nom,
    serveur: connexion.serveur,
    base: connexion.base,
    utilisateur: connexion.utilisateur,
    chiffrerEchange: connexion.chiffrerEchange,
    accepterCertificatInconnu: connexion.accepterCertificatInconnu
  }
}

function cleDeNom(nom: string): string {
  return nom.trim().toLocaleLowerCase('fr')
}

function lireConnexions(): ConnexionChiffree[] {
  return lireJson<ConnexionChiffree[]>(cheminFichier(), [])
}

function cheminFichier(): string {
  return cheminDonnees(FICHIER)
}
