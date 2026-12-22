import type { LiensDeBranche } from '@shared/contrat'

// Adresses web d'une branche, pour la partager par un lien (décision de Damien du 18/12/2026 :
// partage par Git, sans serveur). Calculées sans réseau depuis l'adresse du dépôt distant.

/** L'adresse web du dépôt, sans identifiant ni `.git` : `https://hote/proprietaire/depot`.
 *  `null` si l'adresse n'est pas celle d'un dépôt HTTP(S) ou SSH lisible. Une adresse distante
 *  peut porter un jeton (`https://jeton@hote/…`) : il n'en sort jamais. */
export function adresseWebDuDepot(distante: string): string | null {
  const brute = distante.trim()
  let hote: string
  let chemin: string

  const scp = /^[^@/\s]+@([^:/\s]+):(.+)$/.exec(brute) // git@hote:proprietaire/depot.git
  if (scp) {
    hote = scp[1]
    chemin = scp[2]
  } else {
    let url: URL
    try {
      url = new URL(brute)
    } catch {
      return null
    }
    if (!['https:', 'http:', 'ssh:'].includes(url.protocol)) return null
    hote = url.hostname
    // En SSH, le port est celui de SSH, pas celui du site ; en HTTP(S), il est gardé.
    if (url.protocol !== 'ssh:' && url.port) hote += `:${url.port}`
    chemin = url.pathname
    if (url.protocol === 'http:') return construire('http', hote, chemin)
  }
  return construire('https', hote, chemin)
}

function construire(protocole: string, hote: string, chemin: string): string | null {
  const net = chemin
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .replace(/\.git$/, '')
  if (!hote || net.split('/').length < 2) return null
  return `${protocole}://${hote}/${net}`
}

/** GitHub d'après son nom d'hôte ; tout autre hôte est traité comme un Gitea (celui de Damien). */
export function hebergeurDe(adresseWeb: string): LiensDeBranche['hebergeur'] {
  return new URL(adresseWeb).hostname.toLowerCase() === 'github.com' ? 'github' : 'gitea'
}

/** Un nom de branche dans une adresse : chaque segment encodé, les `/` gardés. */
function enChemin(branche: string): string {
  return branche.split('/').map(encodeURIComponent).join('/')
}

export function liensDeBranche(
  adresseWeb: string,
  branche: string,
  principale: string,
  poussee: Pick<LiensDeBranche, 'poussee' | 'commitsAPousser'>
): LiensDeBranche {
  const hebergeur = hebergeurDe(adresseWeb)
  const b = enChemin(branche)
  const p = enChemin(principale)
  return hebergeur === 'github'
    ? {
        hebergeur,
        branche: `${adresseWeb}/tree/${b}`,
        comparaison: `${adresseWeb}/compare/${p}...${b}?expand=1`,
        ...poussee
      }
    : {
        hebergeur,
        branche: `${adresseWeb}/src/branch/${b}`,
        comparaison: `${adresseWeb}/compare/${p}...${b}`,
        ...poussee
      }
}
