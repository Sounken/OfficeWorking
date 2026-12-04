// Adresse d'un SQL Server telle que l'utilisateur la saisit, sous les formes de SQL Server
// Management Studio : « hote », « hote\instance » ou « hote,port ».

export interface AdresseServeur {
  hote: string
  /** Instance nommée, trouvée par le service SQL Server Browser du serveur. */
  instance: string | null
  port: number | null
}

/** Alias du poste local admis par Management Studio, que le pilote ne comprend pas. */
const ALIAS_POSTE_LOCAL = new Set(['.', '(local)', 'localhost'])
const HOTE = /^[\p{L}\p{N}._-]+$/u
const INSTANCE = /^[\p{L}\p{N}_$#-]+$/u
const PORT_MAX = 65_535

/** Rend `null` si la saisie ne suit aucune des trois formes. */
export function analyserAdresseServeur(saisie: string): AdresseServeur | null {
  const texte = saisie.trim().replace(/^tcp:/i, '')
  const virgule = texte.indexOf(',')
  const barre = texte.indexOf('\\')
  // Une instance et un port ensemble sont ambigus : le port l'emporterait sans le dire.
  if (virgule >= 0 && barre >= 0) return null

  if (virgule >= 0) {
    const hote = normaliserHote(texte.slice(0, virgule))
    const port = lirePort(texte.slice(virgule + 1))
    return hote === null || port === null ? null : { hote, instance: null, port }
  }

  if (barre >= 0) {
    const hote = normaliserHote(texte.slice(0, barre))
    const instance = texte.slice(barre + 1).trim()
    if (hote === null || !INSTANCE.test(instance)) return null
    return { hote, instance, port: null }
  }

  const hote = normaliserHote(texte)
  return hote === null ? null : { hote, instance: null, port: null }
}

function normaliserHote(texte: string): string | null {
  const hote = texte.trim()
  if (ALIAS_POSTE_LOCAL.has(hote.toLowerCase())) return 'localhost'
  return HOTE.test(hote) ? hote : null
}

function lirePort(texte: string): number | null {
  const net = texte.trim()
  if (!/^\d{1,5}$/.test(net)) return null
  const port = Number(net)
  return port >= 1 && port <= PORT_MAX ? port : null
}
