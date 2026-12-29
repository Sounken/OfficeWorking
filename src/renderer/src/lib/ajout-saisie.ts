// Le panneau de droite ajoute des pièces au message en cours d'écriture (un élément montré dans
// une page) : rien ne part sans que l'utilisateur l'envoie.

type Recevoir = (fichiers: File[]) => void

const saisies = new Map<string, Recevoir>()

/** La saisie du fil s'annonce ; rend de quoi se retirer. */
export function recevoirAjouts(filId: string, recevoir: Recevoir): () => void {
  saisies.set(filId, recevoir)
  return () => {
    if (saisies.get(filId) === recevoir) saisies.delete(filId)
  }
}

export function ajouterALaSaisie(filId: string, fichiers: File[]): void {
  const recevoir = saisies.get(filId)
  if (!recevoir) throw new Error('Ouvrez une discussion pour y joindre cet élément.')
  recevoir(fichiers)
}
