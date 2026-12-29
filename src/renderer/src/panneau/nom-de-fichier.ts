/** Le nom d'un fichier et son dossier, barre finale comprise. */
export function nomEtDossier(chemin: string): { nom: string; dossier: string } {
  const coupure = chemin.lastIndexOf('/')
  return coupure < 0
    ? { nom: chemin, dossier: '' }
    : { nom: chemin.slice(coupure + 1), dossier: chemin.slice(0, coupure + 1) }
}

/** Les trois derniers dossiers suffisent à reconnaître un fichier ; le chemin entier est au survol. */
export function dossierCourt(dossier: string): string {
  const parties = dossier.split('/').filter(Boolean)
  return parties.length > 3 ? `…/${parties.slice(-3).join('/')}/` : dossier
}
