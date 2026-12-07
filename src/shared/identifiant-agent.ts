// Partagé : le moteur en tire l'identifiant d'un agent créé par le chef d'équipe, l'interface
// celui d'un agent créé à la main, et les deux doivent tomber d'accord.

/** Identifiant d'un agent tiré de son prénom : « Léa-Marie » donne « lea-marie ». Vide si le
 *  prénom n'a aucune lettre latine ni aucun chiffre. */
export function identifiantDepuisPrenom(prenom: string): string {
  return prenom
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
