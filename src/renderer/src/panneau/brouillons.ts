import { useSyncExternalStore } from 'react'

// Les fichiers en cours de modification, gardés hors des composants : changer de fichier, d'onglet
// ou de fil ne perd pas ce qui est tapé. En mémoire seulement : un fichier peut contenir un secret.

export interface Brouillon {
  /** Le texte du fichier quand il a été ouvert ou enregistré. */
  base: string
  /** L'état du fichier sur le disque à ce moment. */
  version: string
  texte: string
}

let brouillons: ReadonlyMap<string, Brouillon> = new Map()
const abonnes = new Set<() => void>()

const cle = (projetId: string, chemin: string): string => `${projetId}\n${chemin}`

export const estModifie = ({ base, texte }: Brouillon): boolean => base !== texte

const compter = (): number => [...brouillons.values()].filter(estModifie).length

export function noterBrouillon(
  projetId: string,
  chemin: string,
  brouillon: Brouillon | null
): void {
  const avant = compter()
  const suivants = new Map(brouillons)
  if (brouillon) suivants.set(cle(projetId, chemin), brouillon)
  else suivants.delete(cle(projetId, chemin))
  brouillons = suivants
  // Le moteur demande confirmation avant de fermer l'application.
  if (compter() !== avant) void window.bureau.fichiers.noterBrouillons(compter())
  for (const abonne of abonnes) abonne()
}

/** Le fichier vient d'être écrit avec `texte` : ce qui a été tapé pendant ce temps reste à
 *  enregistrer. */
export function noterEnregistre(
  projetId: string,
  chemin: string,
  texte: string,
  version: string
): void {
  const courant = brouillons.get(cle(projetId, chemin))
  if (courant) noterBrouillon(projetId, chemin, { ...courant, base: texte, version })
}

/** Le projet quitte l'application : ses brouillons ne s'enregistreraient plus. */
export function oublierBrouillons(projetId: string): void {
  const debut = cle(projetId, '')
  for (const id of brouillons.keys()) {
    if (id.startsWith(debut)) noterBrouillon(projetId, id.slice(debut.length), null)
  }
}

/** L'utilisateur quitte le fichier : ouvert à la modification sans rien y changer, il se relira. */
export function quitterBrouillon(projetId: string, chemin: string): void {
  const brouillon = brouillons.get(cle(projetId, chemin))
  if (brouillon && !estModifie(brouillon)) noterBrouillon(projetId, chemin, null)
}

function useBrouillons(): ReadonlyMap<string, Brouillon> {
  return useSyncExternalStore(
    (abonne) => {
      abonnes.add(abonne)
      return () => abonnes.delete(abonne)
    },
    () => brouillons
  )
}

export function useBrouillon(projetId: string, chemin: string): Brouillon | null {
  return useBrouillons().get(cle(projetId, chemin)) ?? null
}

/** Les fichiers du projet modifiés et pas encore enregistrés. */
export function useFichiersModifies(projetId: string): ReadonlySet<string> {
  const debut = cle(projetId, '')
  return new Set(
    [...useBrouillons()].flatMap(([id, brouillon]) =>
      id.startsWith(debut) && estModifie(brouillon) ? [id.slice(debut.length)] : []
    )
  )
}
