import type { CopieDuProjet, FichierModifie } from '@shared/contrat'

function normaliser(chemin: string): string {
  return chemin.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

/** Le chemin complet d'un fichier cité dans un fil : relatif au projet, ou déjà complet. */
function cheminComplet(copies: readonly CopieDuProjet[], chemin: string): string | undefined {
  if (/^([a-z]:)?[\\/]/i.test(chemin)) return normaliser(chemin)
  const projet = copies.find((copie) => copie.principale)
  return projet && normaliser(`${projet.dossier}/${chemin}`)
}

/** La copie de travail où se trouve un fichier cité dans un fil : son chemin y est relatif au
 *  projet, ou complet quand il en sort. Une copie rangée dans le dossier du projet l'emporte sur
 *  lui. `undefined` si aucune copie ne le contient. */
export function copieDuFichier(
  copies: readonly CopieDuProjet[],
  chemin: string
): CopieDuProjet | undefined {
  const complet = cheminComplet(copies, chemin)
  if (complet === undefined) return undefined
  return copies
    .filter((copie) => complet.startsWith(`${normaliser(copie.dossier)}/`))
    .reduce<CopieDuProjet | undefined>(
      (retenue, copie) =>
        !retenue || copie.dossier.length > retenue.dossier.length ? copie : retenue,
      undefined
    )
}

/** Le changement qui porte sur un fichier cité dans un fil, dans la copie affichée. */
export function changementDuFichier(
  copies: readonly CopieDuProjet[],
  copie: CopieDuProjet,
  fichiers: readonly FichierModifie[],
  chemin: string
): FichierModifie | undefined {
  const complet = cheminComplet(copies, chemin)
  return fichiers.find((f) => normaliser(`${copie.dossier}/${f.chemin}`) === complet)
}
