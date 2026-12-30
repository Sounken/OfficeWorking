import { randomUUID } from 'crypto'
import { safeStorage } from 'electron'
import { z } from 'zod'
import type { CleApi, SaisieCleApi } from '@shared/contrat'
import { SERVICES_API, type ServiceApi } from '@shared/services-api'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { adresseDeBase, ErreurApi, lireEntete, verifierSecrets, type Secrets } from './regles'

// Les clés des services, dans le dossier de l'utilisateur. Chiffrées par Windows (safeStorage)
// comme les mots de passe des bases : une clé ne sort d'ici que pour un appel vers son service
// (`appel.ts`), jamais vers l'interface, un agent, un journal ou un message d'erreur.

interface CleChiffree extends CleApi {
  secretsChiffres: string
}

/** Protégé en lecture contre les agents : `accords/dossier-donnees.ts`. */
const FICHIER = 'cles-api.json'
const NOM_MAX = 60

const schemaSaisie = z.object({
  nom: z.string(),
  service: z.enum(Object.keys(SERVICES_API) as [ServiceApi, ...ServiceApi[]]),
  adresse: z.string(),
  entete: z.string(),
  ecriture: z.boolean(),
  secrets: z.record(z.string(), z.string())
})

export function listerCles(): CleApi[] {
  return lireCles().map(versPublique)
}

/** Une clé du même nom est remplacée. */
export function enregistrerCle(saisie: SaisieCleApi): CleApi[] {
  const lue = schemaSaisie.safeParse(saisie)
  if (!lue.success) throw new Error('La saisie de clé reçue de la fenêtre est mal formée.')
  const { service, ecriture } = lue.data
  const nom = lue.data.nom.trim() || SERVICES_API[service].libelle
  if (nom.length > NOM_MAX) throw new ErreurApi(`Le nom dépasse ${NOM_MAX} caractères.`)
  if (/\p{C}/u.test(nom)) throw new ErreurApi('Le nom contient un caractère invisible.')
  const adresse = adresseDeBase(service, lue.data.adresse)
  const entete = service === 'autre' ? lue.data.entete.trim() : null
  if (entete !== null) lireEntete(entete)
  const secrets = verifierSecrets(service, lue.data.secrets)
  // Jamais de repli en clair : sans chiffrement, la clé n'est pas enregistrée.
  if (!safeStorage.isEncryptionAvailable()) {
    throw new ErreurApi(
      "Le chiffrement de Windows n'est pas disponible : la clé n'est pas enregistrée."
    )
  }
  const secretsChiffres = safeStorage.encryptString(JSON.stringify(secrets)).toString('base64')
  const cle = { id: randomUUID(), nom, service, adresse, entete, ecriture, secretsChiffres }
  ecrireCles([...lireCles().filter((c) => cleDeNom(c.nom) !== cleDeNom(nom)), cle])
  return listerCles()
}

export function changerEcriture(cleId: string, ecriture: boolean): CleApi[] {
  if (typeof ecriture !== 'boolean') {
    throw new Error('Le droit reçu de la fenêtre est mal formé.')
  }
  ecrireCles(lireCles().map((c) => (c.id === cleId ? { ...c, ecriture } : c)))
  return listerCles()
}

export function supprimerCle(cleId: string): CleApi[] {
  const cles = lireCles()
  const restantes = cles.filter((c) => c.id !== cleId)
  if (restantes.length !== cles.length) ecrireCles(restantes)
  return listerCles()
}

export type CleOuverte = CleApi & { secrets: Secrets }

/** Réservé à `appel.ts` : seul un appel lit la clé. */
export function ouvrirCle(cleId: string): CleOuverte {
  const cle = lireCles().find((c) => c.id === cleId)
  if (!cle) throw new ErreurApi("Cette clé n'existe plus.")
  let clair: string
  try {
    clair = safeStorage.decryptString(Buffer.from(cle.secretsChiffres, 'base64'))
  } catch {
    // Fichier venu d'une autre session Windows ou d'un autre poste : seule une nouvelle saisie répare.
    throw new ErreurApi(
      `La clé « ${cle.nom} » ne peut pas être déchiffrée sur ce poste : saisissez-la de nouveau dans les Réglages.`
    )
  }
  return { ...versPublique(cle), secrets: JSON.parse(clair) as Secrets }
}

/** Les agents désignent une clé par son nom, sans tenir compte de la casse. */
export function trouverCleParNom(nom: string): CleApi | null {
  return listerCles().find((c) => cleDeNom(c.nom) === cleDeNom(nom)) ?? null
}

/** Champ par champ, pour que la clé chiffrée ne suive jamais par mégarde. */
function versPublique({ id, nom, service, adresse, entete, ecriture }: CleChiffree): CleApi {
  return { id, nom, service, adresse, entete, ecriture }
}

function cleDeNom(nom: string): string {
  return nom.trim().toLocaleLowerCase('fr')
}

function lireCles(): CleChiffree[] {
  return lireJson<CleChiffree[]>(cheminDonnees(FICHIER), [])
}

function ecrireCles(cles: CleChiffree[]): void {
  ecrireJson(cheminDonnees(FICHIER), cles)
}
