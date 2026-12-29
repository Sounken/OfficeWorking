import { safeStorage } from 'electron'
import { z } from 'zod'
import type { JetonDepot, SaisieJeton } from '@shared/contrat'
import { hebergeurDe } from '../changements/liens'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'

// Les jetons d'accès aux sites des dépôts, un par site (protocole, hôte et port). Chiffrés par
// Windows (safeStorage) comme les mots de passe des serveurs : un jeton ne sort d'ici que pour un
// appel vers son site (`forge-acces.ts`), jamais vers l'interface, un agent, un journal ou un
// message d'erreur.

interface JetonChiffre {
  site: string
  jetonChiffre: string
}

/** Protégé en lecture contre les agents : `accords/dossier-donnees.ts`. */
const FICHIER = 'jetons.json'

const schemaSaisie = z.object({ adresse: z.string(), jeton: z.string() })

/** Le site d'une adresse saisie. Lève une erreur en une phrase si elle ne convient pas. */
export function siteDeLAdresse(adresse: string): string {
  const url = URL.parse(adresse.trim())
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error("L'adresse du site doit commencer par http:// ou https://.")
  }
  if (url.username || url.password) {
    throw new Error("L'adresse du site ne doit pas contenir d'identifiant.")
  }
  // Un jeton GitHub ne part jamais en clair, et son site se nomme sans `www` ni `api`.
  return /^(?:www\.|api\.)?github\.com$/.test(url.hostname) ? 'https://github.com' : url.origin
}

export function listerJetons(): JetonDepot[] {
  return lireJetons().map(({ site }) => ({ site, hebergeur: hebergeurDe(site) }))
}

export function enregistrerJeton(saisie: SaisieJeton): JetonDepot[] {
  const lue = schemaSaisie.safeParse(saisie)
  if (!lue.success) throw new Error('La saisie de jeton reçue de la fenêtre est mal formée.')
  const site = siteDeLAdresse(lue.data.adresse)
  const jeton = lue.data.jeton.trim()
  if (jeton === '') throw new Error('Le jeton est obligatoire.')
  // Il part dans un en-tête : ni espace, ni retour à la ligne, ni accent.
  if (!/^[\x21-\x7e]{1,1000}$/.test(jeton)) {
    throw new Error('Le jeton contient un espace ou un caractère inattendu : copiez-le de nouveau.')
  }
  // Jamais de repli en clair : sans chiffrement, le jeton n'est pas enregistré.
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error(
      "Le chiffrement de Windows n'est pas disponible : le jeton n'est pas enregistré."
    )
  }
  const jetonChiffre = safeStorage.encryptString(jeton).toString('base64')
  ecrireJetons([...lireJetons().filter((j) => j.site !== site), { site, jetonChiffre }])
  return listerJetons()
}

export function supprimerJeton(site: string): JetonDepot[] {
  const jetons = lireJetons()
  const restants = jetons.filter((j) => j.site !== site)
  if (restants.length !== jetons.length) ecrireJetons(restants)
  return listerJetons()
}

/** Le jeton saisi pour ce site exact (protocole, hôte et port) ; `null` s'il n'y en a pas. */
export function jetonPour(site: string): string | null {
  const trouve = lireJetons().find((j) => j.site === site)
  if (!trouve) return null
  try {
    return safeStorage.decryptString(Buffer.from(trouve.jetonChiffre, 'base64'))
  } catch {
    // Fichier venu d'une autre session Windows ou d'un autre poste : seule une nouvelle saisie répare.
    throw new Error(
      `Le jeton de ${new URL(site).host} ne peut pas être déchiffré sur ce poste : saisissez-le de nouveau dans les Réglages.`
    )
  }
}

function lireJetons(): JetonChiffre[] {
  return lireJson<JetonChiffre[]>(cheminDonnees(FICHIER), [])
}

function ecrireJetons(jetons: JetonChiffre[]): void {
  ecrireJson(cheminDonnees(FICHIER), jetons)
}
