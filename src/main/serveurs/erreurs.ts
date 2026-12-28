// Échecs attendus d'un accès à un serveur : ils reviennent à l'agent ou à l'interface comme une
// phrase claire. Une phrase cite le nom donné au serveur et celui du compte, jamais l'adresse ni un
// mot de passe : un agent ne doit pas les connaître.

export const DELAI_CONNEXION_MS = 15_000

export class ErreurServeur extends Error {
  override name = 'ErreurServeur'
}

/** La clé présentée par le serveur n'est pas celle que l'utilisateur a reconnue, ou il n'en a
 *  encore reconnu aucune. Le mot de passe n'a pas été envoyé. */
export class ErreurEmpreinte extends ErreurServeur {
  override name = 'ErreurEmpreinte'
  constructor(
    message: string,
    readonly empreinte: string
  ) {
    super(message)
  }
}

const CODES_INJOIGNABLE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT'
])

/** Traduit une erreur de la bibliothèque SSH en échec attendu ; rend `null` pour une anomalie, que
 *  l'appelant laisse remonter. */
export function traduireErreurSsh(erreur: unknown, nomServeur: string): ErreurServeur | null {
  if (!(erreur instanceof Error)) return null
  const { level, code } = erreur as Error & { level?: unknown; code?: unknown }
  const serveur = `« ${nomServeur} »`
  if (level === 'client-authentication') {
    return new ErreurServeur(
      `Le serveur ${serveur} refuse l'ouverture de session : vérifiez l'utilisateur et le mot de passe.`
    )
  }
  // Un autre service répond sur ce port, ou un serveur trop ancien pour les échanges chiffrés admis.
  if (level === 'protocol' || level === 'handshake') {
    return new ErreurServeur(
      `Le serveur ${serveur} ne répond pas en SSH sur ce port, ou son chiffrement est trop ancien.`
    )
  }
  if (level === 'client-timeout') {
    return new ErreurServeur(
      `Le serveur ${serveur} n'a pas répondu dans les ${DELAI_CONNEXION_MS / 1000} secondes.`
    )
  }
  if (level === 'client-dns' || (typeof code === 'string' && CODES_INJOIGNABLE.has(code))) {
    return new ErreurServeur(`Le serveur ${serveur} est injoignable.`)
  }
  return null
}
