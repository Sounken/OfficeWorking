// Brouillon de saisie de chaque fil, gardé le temps de la session de la fenêtre : il survit
// au changement de fil et au rechargement, pas à la fermeture de l'application.
const prefixe = 'brouillon:'

export function lireBrouillon(filId: string): string {
  return sessionStorage.getItem(prefixe + filId) ?? ''
}

export function ecrireBrouillon(filId: string, texte: string): void {
  if (texte) sessionStorage.setItem(prefixe + filId, texte)
  else sessionStorage.removeItem(prefixe + filId)
}
