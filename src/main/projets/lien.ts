// Le lien d'un dépôt, tel qu'on le copie depuis le navigateur ou le bouton « Cloner » du site.
// Fonction pure.

export interface DepotAClone {
  /** Ce que Git reçoit. */
  adresse: string
  /** Le nom du dossier à créer. */
  nom: string
}

/** Ce qui suit le nom du dépôt dans l'adresse d'une de ses pages, sur Gitea, GitHub ou GitLab. */
const PAGES = new Set(
  '- src tree blob raw blame issues pulls pull commits commit compare branches tags releases wiki actions settings projects packages activity graphs'.split(
    ' '
  )
)
const NOMS_RESERVES = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i
const LIEN_INVALIDE =
  "Ce n'est pas le lien d'un dépôt : collez son adresse, comme https://site/proprietaire/depot."

export function lireLienDeDepot(lien: string): DepotAClone {
  const brut = lien.trim()
  // git@site:proprietaire/depot.git ; rien qui commence par un tiret, que ssh lirait en option.
  const scp = /^([\w.]+@[a-z0-9][a-z0-9.-]*):([\w~][\w./~-]*)$/i.exec(brut)
  if (scp) return { adresse: brut, nom: nomDuDossier(scp[2].split('/')) }

  const url = URL.parse(brut)
  if (!url || !['http:', 'https:', 'ssh:'].includes(url.protocol)) throw new Error(LIEN_INVALIDE)
  // Git écrirait l'identifiant en clair dans la configuration du dépôt.
  if (url.password || (url.username && url.protocol !== 'ssh:')) {
    throw new Error("Le lien ne doit pas contenir d'identifiant ni de mot de passe.")
  }
  // Un tiret peut aussi s'écrire « %2D ».
  if (/^-|%/.test(url.hostname) || /^-|%/.test(url.username)) throw new Error(LIEN_INVALIDE)
  const segments = depotDans(url.pathname.split('/').filter(Boolean))
  if (segments.length < 2) throw new Error(LIEN_INVALIDE)
  const compte = url.username ? `${url.username}@` : ''
  return {
    adresse: `${url.protocol}//${compte}${url.host}/${segments.join('/')}`,
    nom: nomDuDossier(segments)
  }
}

function depotDans(segments: string[]): string[] {
  const fin = segments.findIndex((segment, rang) => rang >= 1 && /\.git$/i.test(segment))
  if (fin !== -1) return segments.slice(0, fin + 1)
  const page = segments.findIndex((segment, rang) => rang >= 2 && PAGES.has(segment))
  return page === -1 ? segments : segments.slice(0, page)
}

function nomDuDossier(segments: string[]): string {
  const dernier = segments.at(-1) ?? ''
  const nom = dernier.replace(/\.git$/i, '')
  if (!/^[\w.-]+$/.test(nom) || /^\.*$/.test(nom) || nom.endsWith('.') || NOMS_RESERVES.test(nom)) {
    throw new Error(LIEN_INVALIDE)
  }
  return nom
}
