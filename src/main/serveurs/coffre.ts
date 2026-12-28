import { randomUUID } from 'node:crypto'
import { safeStorage } from 'electron'
import { z } from 'zod'
import type { CompteServeur, SaisieServeur, Serveur } from '@shared/contrat'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { ErreurServeur } from './erreurs'
import { estUneEmpreinte, verifierAdresse } from './saisie'

// Serveurs joints par SSH et leurs comptes, dans le dossier de l'utilisateur. Comme pour les bases,
// chaque mot de passe est chiffré par Windows (safeStorage) : il ne sort d'ici que déchiffré pour ouvrir une session,
// jamais vers l'interface, un agent, un journal ou un message d'erreur.

/** Ce qui est écrit sur le disque : le mot de passe chiffré, encodé en base64. */
interface CompteChiffre extends CompteServeur {
  motDePasseChiffre: string
}
interface ServeurChiffre extends Omit<Serveur, 'comptes'> {
  comptes: CompteChiffre[]
}

/** Protégé en lecture contre les agents : `accords/dossier-donnees.ts`. */
const FICHIER = 'serveurs.json'

/** La saisie vient de la fenêtre : elle est vérifiée avant toute lecture de ses champs. */
const schemaSaisie = z.object({
  id: z.string().optional(),
  nom: z.string(),
  hote: z.string(),
  port: z.number(),
  comptes: z.array(
    z.object({ id: z.string().optional(), utilisateur: z.string(), motDePasse: z.string() })
  )
})

export function listerServeurs(): Serveur[] {
  return lireServeurs().map(versPublic)
}

export function trouverServeur(serveurId: string): Serveur | null {
  const serveur = lireServeurs().find((s) => s.id === serveurId)
  return serveur === undefined ? null : versPublic(serveur)
}

/** Les agents désignent un serveur par son nom, sans tenir compte de la casse. */
export function trouverServeurParNom(nom: string): Serveur | null {
  const serveur = lireServeurs().find((s) => cleDeNom(s.nom) === cleDeNom(nom))
  return serveur === undefined ? null : versPublic(serveur)
}

/** Crée le serveur si la saisie n'a pas d'identifiant, le modifie sinon. La saisie porte tous les
 *  comptes : celui qui n'y est plus est retiré, avec son mot de passe. */
export function enregistrerServeur(saisie: SaisieServeur): Serveur {
  const lue = schemaSaisie.safeParse(saisie)
  if (!lue.success) throw new Error('La saisie de serveur reçue de la fenêtre est mal formée.')
  const { id, port } = lue.data
  const nom = lue.data.nom.trim()
  const hote = lue.data.hote.trim()
  if (nom === '') throw new ErreurServeur('Le nom du serveur est obligatoire.')
  verifierAdresse(hote, port)

  const serveurs = lireServeurs()
  const existant = id === undefined ? undefined : serveurs.find((s) => s.id === id)
  if (id !== undefined && existant === undefined) {
    throw new ErreurServeur("Le serveur à modifier n'existe plus.")
  }
  if (serveurs.some((s) => s.id !== id && cleDeNom(s.nom) === cleDeNom(nom))) {
    throw new ErreurServeur(`Un serveur porte déjà le nom « ${nom} ».`)
  }

  const memeAdresse = existant?.hote === hote && existant.port === port
  const serveur: ServeurChiffre = {
    id: existant?.id ?? randomUUID(),
    nom,
    hote,
    port,
    // Une autre adresse est peut-être une autre machine : sa clé est à reconnaître de nouveau.
    empreinte: memeAdresse ? existant.empreinte : null,
    comptes: chiffrerComptes(lue.data.comptes, memeAdresse ? existant.comptes : [])
  }
  ecrireServeurs([...serveurs.filter((s) => s.id !== serveur.id), serveur])
  return versPublic(serveur)
}

/** L'utilisateur a comparé l'empreinte et la reconnaît : elle sera exigée à chaque session. */
export function reconnaitreEmpreinte(serveurId: string, empreinte: string): Serveur {
  if (typeof empreinte !== 'string' || !estUneEmpreinte(empreinte)) {
    throw new Error("L'empreinte reçue de la fenêtre est mal formée.")
  }
  const serveurs = lireServeurs()
  const existant = serveurs.find((s) => s.id === serveurId)
  if (existant === undefined) throw new ErreurServeur("Le serveur n'existe plus.")
  const serveur = { ...existant, empreinte }
  ecrireServeurs(serveurs.map((s) => (s.id === serveurId ? serveur : s)))
  return versPublic(serveur)
}

export function supprimerServeur(serveurId: string): void {
  const serveurs = lireServeurs()
  const restants = serveurs.filter((s) => s.id !== serveurId)
  if (restants.length !== serveurs.length) ecrireServeurs(restants)
}

/** Réservé au dossier `serveurs` : seule l'ouverture d'une session lit le mot de passe. */
export function dechiffrerMotDePasse(serveurId: string, compteId: string): string {
  const serveur = lireServeurs().find((s) => s.id === serveurId)
  const compte = serveur?.comptes.find((c) => c.id === compteId)
  if (serveur === undefined || compte === undefined) {
    throw new ErreurServeur("Le compte du serveur n'existe plus.")
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new ErreurServeur(
      "Le chiffrement de Windows n'est pas disponible : le mot de passe ne peut pas être lu."
    )
  }
  try {
    return safeStorage.decryptString(Buffer.from(compte.motDePasseChiffre, 'base64'))
  } catch {
    // Fichier venu d'une autre session Windows ou d'un autre poste : seule une nouvelle saisie
    // répare, et l'erreur d'origine n'apprend rien de plus à l'utilisateur.
    throw new ErreurServeur(
      `Le mot de passe du compte « ${compte.utilisateur} » (serveur « ${serveur.nom} ») ne peut pas être déchiffré sur ce poste : saisissez-le de nouveau.`
    )
  }
}

/** `connus` : les comptes dont le mot de passe enregistré peut resservir. Vide quand l'adresse a
 *  changé : le mot de passe d'un serveur ne part jamais vers un autre sans avoir été saisi pour lui. */
function chiffrerComptes(
  saisis: SaisieServeur['comptes'],
  connus: readonly CompteChiffre[]
): CompteChiffre[] {
  if (saisis.length === 0) throw new ErreurServeur('Le serveur doit avoir au moins un compte.')
  const vus = new Set<string>()
  return saisis.map((saisi) => {
    const utilisateur = saisi.utilisateur.trim()
    if (utilisateur === '') throw new ErreurServeur("L'utilisateur est obligatoire.")
    // Un serveur Linux distingue les majuscules dans un nom de compte.
    if (vus.has(utilisateur)) {
      throw new ErreurServeur(`Le compte « ${utilisateur} » est saisi deux fois.`)
    }
    vus.add(utilisateur)
    const connu = connus.find((c) => c.id === saisi.id && c.utilisateur === utilisateur)
    if (saisi.motDePasse === '' && connu === undefined) {
      throw new ErreurServeur(`Saisissez le mot de passe du compte « ${utilisateur} ».`)
    }
    return {
      id: connu?.id ?? randomUUID(),
      utilisateur,
      motDePasseChiffre:
        saisi.motDePasse === '' && connu ? connu.motDePasseChiffre : chiffrer(saisi.motDePasse)
    }
  })
}

function chiffrer(motDePasse: string): string {
  // Jamais de repli en clair : sans chiffrement, le serveur n'est pas enregistré.
  if (!safeStorage.isEncryptionAvailable()) {
    throw new ErreurServeur(
      "Le chiffrement de Windows n'est pas disponible : le serveur n'est pas enregistré."
    )
  }
  return safeStorage.encryptString(motDePasse).toString('base64')
}

/** Champ par champ, pour que le mot de passe chiffré ne suive jamais par mégarde. */
function versPublic(serveur: ServeurChiffre): Serveur {
  return {
    id: serveur.id,
    nom: serveur.nom,
    hote: serveur.hote,
    port: serveur.port,
    empreinte: serveur.empreinte,
    comptes: serveur.comptes.map(({ id, utilisateur }) => ({ id, utilisateur }))
  }
}

function cleDeNom(nom: string): string {
  return nom.trim().toLocaleLowerCase('fr')
}

function lireServeurs(): ServeurChiffre[] {
  return lireJson<ServeurChiffre[]>(cheminDonnees(FICHIER), [])
}

function ecrireServeurs(serveurs: ServeurChiffre[]): void {
  ecrireJson(cheminDonnees(FICHIER), serveurs)
}
