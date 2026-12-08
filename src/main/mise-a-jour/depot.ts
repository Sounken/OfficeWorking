// Où trouver les versions publiées. Le dépôt est sur GitHub : son API dit quelle est la dernière
// version, et chaque version porte en pièces jointes l'installeur, son `.blockmap` et
// `latest.yml`. electron-updater lit ces fichiers dans le dossier de téléchargement de la
// version (fournisseur « generic »).
//
// Sur github.com, l'API est à part (api.github.com). Toute autre adresse est lue comme un
// serveur GitHub Enterprise, dont l'API est sous `/api/v3` : c'est aussi ce que sert le faux
// dépôt qui vérifie le mécanisme (OFFICEWORKING_MAJ_ESSAI).

const ETIQUETTE_DE_VERSION = /^v\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/

/** Adresse de l'API qui rend la dernière version publiée (ni brouillon ni préversion), à partir
 *  de l'adresse du dépôt (« https://github.com/proprietaire/depot »). `null` si l'adresse n'est
 *  pas celle d'un dépôt. */
export function adresseDerniereVersion(depot: string): string | null {
  const racine = racineDuDepot(depot)
  if (!racine) return null
  return `${racineDeLApi(racine.origine)}/repos${racine.chemin}/releases/latest`
}

/** Dossier des pièces jointes d'une version. L'étiquette vient du serveur : elle est vérifiée
 *  avant d'entrer dans une adresse. */
export function adresseTelechargement(depot: string, etiquette: string): string | null {
  const racine = racineDuDepot(depot)
  if (!racine || !ETIQUETTE_DE_VERSION.test(etiquette)) return null
  return `${racine.origine}${racine.chemin}/releases/download/${etiquette}`
}

/** L'étiquette (« v0.2.0 ») d'une réponse de l'API `releases/latest`, ou `null` si la réponse
 *  n'a pas la forme attendue. */
export function etiquetteDeLaReponse(reponse: unknown): string | null {
  if (typeof reponse !== 'object' || reponse === null || !('tag_name' in reponse)) return null
  const { tag_name: etiquette } = reponse
  return typeof etiquette === 'string' && ETIQUETTE_DE_VERSION.test(etiquette) ? etiquette : null
}

function racineDeLApi(origine: string): string {
  return origine === 'https://github.com' ? 'https://api.github.com' : `${origine}/api/v3`
}

function racineDuDepot(depot: string): { origine: string; chemin: string } | null {
  const adresse = URL.parse(depot)
  if (!adresse || (adresse.protocol !== 'http:' && adresse.protocol !== 'https:')) return null
  const chemin = adresse.pathname.replace(/\/+$/, '')
  // Un dépôt GitHub, c'est « /proprietaire/depot » : rien avant, rien après.
  if (!/^\/[^/]+\/[^/]+$/.test(chemin)) return null
  return { origine: adresse.origin, chemin }
}
