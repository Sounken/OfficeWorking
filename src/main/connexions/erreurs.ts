// Échecs attendus d'une connexion ou d'une lecture : ils reviennent à l'agent ou à l'interface
// comme une phrase claire, jamais comme un texte technique du pilote. Une phrase ne cite que le
// nom donné à la connexion : un agent ne doit connaître ni le serveur ni le compte.

/** Délais d'une lecture, cités par les messages d'erreur. */
export const DELAI_CONNEXION_MS = 15_000
export const DELAI_REQUETE_MS = 30_000

/** Échec attendu : connexion inconnue, requête refusée, serveur injoignable, identifiants
 *  refusés, délai dépassé, saisie invalide. Son message s'affiche tel quel. */
export class ErreurConnexion extends Error {
  override name = 'ErreurConnexion'
}

/** Ce que les erreurs du pilote `mssql` portent : un nom de classe et un code. */
interface ErreurPilote {
  name: string
  code: string
  message: string
}

/** Le serveur présente un certificat qu'aucune autorité connue du poste ne garantit. */
const CERTIFICAT_NON_VERIFIE = /self[- ]signed|unable to verify|certificate chain|cert_/i

/** Négociation TLS refusée : cas typique d'un SQL Server 2014 non mis à jour. */
const ECHEC_CHIFFREMENT = /ssl|tls|certificate|handshake|unsupported protocol/i

/** Traduit une erreur du pilote en échec attendu ; rend `null` pour une anomalie, que
 *  l'appelant laisse remonter. */
export function traduireErreurPilote(
  erreur: unknown,
  nomConnexion: string
): ErreurConnexion | null {
  if (!estErreurPilote(erreur)) return null
  const connexion = `« ${nomConnexion} »`

  if (erreur.name === 'ConnectionError') {
    switch (erreur.code) {
      case 'ELOGIN':
        return new ErreurConnexion(
          `Le serveur de la connexion ${connexion} refuse l'ouverture de session : vérifiez l'utilisateur, le mot de passe et la base.`
        )
      case 'ETIMEOUT':
        return new ErreurConnexion(
          `Le serveur de la connexion ${connexion} n'a pas répondu dans les ${secondes(DELAI_CONNEXION_MS)} secondes.`
        )
      case 'EINSTLOOKUP':
        return new ErreurConnexion(
          `L'instance nommée de la connexion ${connexion} est introuvable : vérifiez son nom et le service SQL Server Browser du serveur.`
        )
      case 'ESOCKET':
        if (CERTIFICAT_NON_VERIFIE.test(erreur.message)) {
          return new ErreurConnexion(
            `Le certificat du serveur de la connexion ${connexion} n'a pas pu être vérifié : cochez « Accepter un certificat non vérifié » si ce serveur est bien le vôtre.`
          )
        }
        return ECHEC_CHIFFREMENT.test(erreur.message)
          ? new ErreurConnexion(
              `Le chiffrement de l'échange avec le serveur de la connexion ${connexion} a échoué : décochez « Chiffrer l'échange » pour un serveur ancien.`
            )
          : new ErreurConnexion(`Le serveur de la connexion ${connexion} est injoignable.`)
      default:
        return null
    }
  }

  if (erreur.name === 'RequestError') {
    switch (erreur.code) {
      case 'ETIMEOUT':
        return new ErreurConnexion(
          `La requête a dépassé le délai de ${secondes(DELAI_REQUETE_MS)} secondes : affinez-la.`
        )
      case 'EREQUEST':
        // Message de SQL Server lui-même (colonne inconnue, droit refusé…) : c'est ce dont
        // l'agent a besoin pour corriger sa requête, et il ne contient pas d'identifiant.
        return new ErreurConnexion(
          `SQL Server a refusé la requête : ${finirLaPhrase(erreur.message)}`
        )
      default:
        return null
    }
  }

  return null
}

function estErreurPilote(erreur: unknown): erreur is ErreurPilote {
  if (!(erreur instanceof Error)) return false
  const code: unknown = (erreur as Error & { code?: unknown }).code
  return typeof code === 'string'
}

function secondes(millisecondes: number): number {
  return Math.round(millisecondes / 1000)
}

function finirLaPhrase(texte: string): string {
  const net = texte.trim()
  return /[.!?]$/.test(net) ? net : `${net}.`
}
