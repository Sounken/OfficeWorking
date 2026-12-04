import { ConnectionPool, type Request, type config as ConfigurationPilote } from 'mssql'
import type { ConnexionBase, LectureBase } from '@shared/contrat'
import { ajouterLigne, cheminDonnees } from '../noyau/stockage'
import { lireReglages } from '../reglages/reglages'
import { analyserAdresseServeur, type AdresseServeur } from './adresse'
import { dechiffrerMotDePasse, trouverConnexionParNom } from './coffre'
import {
  DELAI_CONNEXION_MS,
  DELAI_REQUETE_MS,
  ErreurConnexion,
  traduireErreurPilote
} from './erreurs'
import { verifierLecture } from './filtre'

export interface ResultatLecture {
  colonnes: string[]
  lignes: unknown[][]
  /** Vrai si la requête rendait plus de lignes que le plafond des réglages. */
  tronque: boolean
}

const JOURNAL = 'journal-lectures.jsonl'
/** Visible dans les outils d'administration de SQL Server : on sait qui lit. */
const NOM_APPLICATION = 'OfficeWorking'

/** Lecture demandée par un agent : la connexion est désignée par son nom, seul ce qu'il voit. */
export async function lireBase(
  nomConnexion: string,
  requete: string,
  agentId: string
): Promise<ResultatLecture> {
  const verdict = verifierLecture(requete)
  if (!verdict.autorisee) throw new ErreurConnexion(verdict.raison)

  const connexion = trouverConnexionParNom(nomConnexion)
  if (connexion === null) {
    throw new ErreurConnexion(
      `La connexion « ${nomConnexion} » n'existe pas : lister_connexions donne les noms admis.`
    )
  }

  const resultat = await executerLecture(connexion, requete, plafondDeLecture())
  const lecture: LectureBase = {
    date: new Date().toISOString(),
    agentId,
    connexion: connexion.nom,
    requete,
    nombreLignes: resultat.lignes.length
  }
  ajouterLigne(cheminJournal(), lecture)
  return resultat
}

export function cheminJournal(): string {
  return cheminDonnees(JOURNAL)
}

/** Ouvre la connexion, lit au plus `plafond` lignes et la referme. Le filtre de lecture passe
 *  ici aussi : aucun chemin vers le serveur ne l'évite, pas même le test de connexion. */
export async function executerLecture(
  connexion: ConnexionBase,
  requete: string,
  plafond: number
): Promise<ResultatLecture> {
  const verdict = verifierLecture(requete)
  if (!verdict.autorisee) throw new ErreurConnexion(verdict.raison)

  const adresse = analyserAdresseServeur(connexion.serveur)
  if (adresse === null) {
    throw new ErreurConnexion(
      `L'adresse du serveur de la connexion « ${connexion.nom} » n'est pas valide : corrigez-la dans l'application.`
    )
  }

  const pool = new ConnectionPool(
    configuration(connexion, adresse, dechiffrerMotDePasse(connexion.id))
  )
  // Sans écouteur, une erreur de connexion émise en arrière-plan ferait tomber le processus
  // principal. La requête en cours échoue de son côté, avec l'erreur qui est rendue.
  pool.on('error', () => undefined)
  try {
    await pool.connect()
    return await lireEnFlux(pool.request(), requete, plafond)
  } catch (erreur) {
    throw traduireErreurPilote(erreur, connexion.nom) ?? erreur
  } finally {
    await pool.close()
  }
}

function plafondDeLecture(): number {
  const plafond = lireReglages().plafondLignesLecture
  if (!Number.isInteger(plafond) || plafond < 1) {
    throw new Error(`Le plafond de lignes des réglages n'est pas un entier positif : ${plafond}.`)
  }
  return plafond
}

function configuration(
  connexion: ConnexionBase,
  adresse: AdresseServeur,
  motDePasse: string
): ConfigurationPilote {
  return {
    server: adresse.hote,
    port: adresse.port ?? undefined,
    user: connexion.utilisateur,
    password: motDePasse,
    database: connexion.base ?? undefined,
    connectionTimeout: DELAI_CONNEXION_MS,
    requestTimeout: DELAI_REQUETE_MS,
    // Une connexion par lecture, refermée aussitôt : rien ne reste ouvert sur le serveur.
    pool: { min: 0, max: 1 },
    options: {
      // Annonce une lecture seule : un groupe de disponibilité l'envoie vers un secondaire.
      readOnlyIntent: true,
      encrypt: connexion.chiffrerEchange,
      // Refus par défaut : l'identité du serveur est vérifiée, sauf si l'utilisateur a choisi
      // pour cette connexion d'accepter un certificat que le poste ne sait pas vérifier.
      trustServerCertificate: connexion.accepterCertificatInconnu,
      instanceName: adresse.instance ?? undefined,
      appName: NOM_APPLICATION
    }
  }
}

/** Lit en flux pour s'arrêter au plafond sans réécrire la requête : à la première ligne de trop,
 *  le résultat est marqué tronqué et la requête annulée sur le serveur. */
function lireEnFlux(requete: Request, texte: string, plafond: number): Promise<ResultatLecture> {
  return new Promise((resoudre, rejeter) => {
    let colonnes: string[] = []
    const lignes: unknown[][] = []
    let tronque = false
    let jeuxDeResultats = 0
    let echec: unknown = null

    requete.stream = true
    requete.arrayRowMode = true
    requete.on('recordset', (description: unknown) => {
      jeuxDeResultats++
      if (jeuxDeResultats === 1) colonnes = nomsDeColonnes(description)
    })
    requete.on('row', (ligne: unknown) => {
      // Le filtre n'admet qu'un SELECT : seul le premier jeu de résultats compte.
      if (jeuxDeResultats !== 1 || tronque) return
      if (lignes.length < plafond) {
        lignes.push(Array.isArray(ligne) ? ligne : [ligne])
        return
      }
      tronque = true
      requete.cancel()
    })
    requete.on('error', (erreur: unknown) => {
      // L'annulation au plafond se termine par une erreur ECANCEL : elle est voulue.
      if (tronque && codeErreur(erreur) === 'ECANCEL') return
      echec ??= erreur
    })
    requete.on('done', () => {
      if (echec === null) resoudre({ colonnes, lignes, tronque })
      else rejeter(echec)
    })
    requete.query(texte).catch(rejeter)
  })
}

/** En mode tableau, le pilote décrit les colonnes par une liste ordonnée. */
function nomsDeColonnes(description: unknown): string[] {
  if (!Array.isArray(description)) return []
  return description.map((colonne: unknown) => {
    const nom: unknown =
      typeof colonne === 'object' && colonne !== null && 'name' in colonne ? colonne.name : ''
    return typeof nom === 'string' ? nom : ''
  })
}

function codeErreur(erreur: unknown): unknown {
  return typeof erreur === 'object' && erreur !== null && 'code' in erreur ? erreur.code : null
}
