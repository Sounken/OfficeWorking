import { FAILSAFE_SCHEMA, load, YAMLException } from 'js-yaml'
import type { ElementFiche, FicheProjet, Projet, RubriqueFiche } from '@shared/contrat'

// Lecture des notes d'un coffre Obsidian, sans disque : l'en-tête d'une note, la fiche d'un
// projet, et ce qu'elle dit de ses serveurs et de ses bases.

export interface NoteDuCoffre {
  /** Relatif au coffre, avec des `/`. */
  chemin: string
  /** Le nom du fichier sans `.md` : c'est lui qu'un lien `[[…]]` désigne. */
  nom: string
  /** `null` : la note ou son en-tête ne se lit pas. */
  entete: Record<string, unknown> | null
}

const ENTETE = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

/** L'en-tête d'une note ; vide si elle n'en a pas, `null` s'il est illisible. */
export function lireEntete(contenu: string): Record<string, unknown> | null {
  const brut = ENTETE.exec(contenu)?.[1]
  if (brut === undefined) return {}
  try {
    const lu = load(brut, { schema: FAILSAFE_SCHEMA })
    if (lu === null || lu === undefined) return {}
    return typeof lu === 'object' && !Array.isArray(lu) ? (lu as Record<string, unknown>) : null
  } catch (erreur) {
    if (erreur instanceof YAMLException) return null
    throw erreur
  }
}

/** Les textes d'une valeur d'en-tête, seule ou en liste. `[[Note]]` sans guillemets est pour YAML
 *  une liste dans une liste : son texte reste. */
function textesDe(valeur: unknown, profondeur = 0): string[] {
  // Une ancre YAML peut faire une liste qui se contient elle-même, ou qui se répète sans fin.
  if (Array.isArray(valeur)) {
    return profondeur < 3
      ? valeur.slice(0, 50).flatMap((element) => textesDe(element, profondeur + 1))
      : []
  }
  if (typeof valeur !== 'string') return []
  const texte = valeur.trim()
  return texte === '' || texte === '~' || texte === 'null' ? [] : [texte]
}

const LIEN = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g

const sansLiens = (texte: string): string =>
  texte.replace(LIEN, (_, cible: string, affiche?: string) => affiche || cible).trim()

const cleDeNom = (nom: string): string =>
  nom
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '')

const cleDeChemin = (chemin: string): string =>
  chemin.trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()

/** Une base, un serveur ou une réunion peuvent porter le nom du projet : leur note n'est pas sa
 *  fiche. */
function estUneFiche({ entete }: NoteDuCoffre): boolean {
  if (entete === null) return false
  const type = textesDe(entete.type)[0]
  if (type !== undefined && cleDeNom(type) !== 'projet') return false
  return ['depots', 'serveurs', 'bases_de_donnees'].some((cle) => cle in entete)
}

/** La fiche du projet : celle qui cite son dossier dans `depots`, sinon celle qui porte son nom. */
export function ficheDuProjet(
  projet: Pick<Projet, 'nom' | 'chemin'>,
  notes: readonly NoteDuCoffre[]
): NoteDuCoffre | undefined {
  const dossier = cleDeChemin(projet.chemin)
  const parDossier = notes.find(({ entete }) =>
    textesDe(entete?.depots).some((depot) => {
      const cle = cleDeChemin(depot)
      // Une précision peut suivre : « C:/Projets/Appli (poste de développement) ».
      return cle === dossier || cle.startsWith(`${dossier} (`)
    })
  )
  if (parDossier) return parDossier
  const homonymes = notes.filter(({ nom }) => cleDeNom(nom) === cleDeNom(projet.nom))
  return homonymes.find(estUneFiche) ?? homonymes.find(({ entete }) => entete === null)
}

/** Ce que la note d'un serveur ou d'une base en dit, en quelques mots. */
function detailsDe({ entete }: NoteDuCoffre): string[] {
  if (!entete) return []
  const lire = (cle: string): string => {
    const texte = textesDe(entete[cle]).map(sansLiens).join(', ')
    return estAConfirmer(texte) ? '' : texte
  }
  const moteur = [lire('moteur'), lire('version')].filter(Boolean).join(' ')
  const port = lire('port')
  const details = lire('moteur')
    ? [
        moteur,
        lire('serveur') && `sur ${lire('serveur')}`,
        lire('instance'),
        port && `port ${port}`
      ]
    : [lire('role'), lire('environnement'), lire('os'), lire('adresse_ip')]
  return [...new Set(details.filter(Boolean))]
}

const REPONSES = new Map([
  ['true', 'Oui'],
  ['false', 'Non']
])

/** La note que désigne un lien : par son chemin s'il en donne un, sinon par son nom. */
function noteDuLien(cible: string, notes: readonly NoteDuCoffre[]): NoteDuCoffre | undefined {
  const chemin = `/${cleDeChemin(cible).replace(/^\/+|\.md$/g, '')}.md`
  const nom = cleDeNom(cible.slice(cible.lastIndexOf('/') + 1))
  return (
    (cible.includes('/')
      ? notes.find((note) => `/${cleDeChemin(note.chemin)}`.endsWith(chemin))
      : undefined) ?? notes.find((note) => cleDeNom(note.nom) === nom)
  )
}

const estAConfirmer = (texte: string): boolean => /^[aà][\s_-]confirmer$/i.test(texte)

function elementDe(texte: string, notes: readonly NoteDuCoffre[]): ElementFiche {
  const cible = [...texte.matchAll(LIEN)][0]?.[1]?.trim() ?? texte
  const note = noteDuLien(cible, notes)
  return {
    texte: estAConfirmer(texte) ? 'À confirmer' : (REPONSES.get(texte) ?? sansLiens(texte)),
    note: note?.chemin ?? null,
    details: note ? detailsDe(note) : []
  }
}

const RUBRIQUES: readonly { id: RubriqueFiche['id']; cle: string; toujours: boolean }[] = [
  // Ce qu'on vient chercher : vide, la fiche le dit au lieu de le taire.
  { id: 'serveurs', cle: 'serveurs', toujours: true },
  { id: 'bases', cle: 'bases_de_donnees', toujours: true },
  { id: 'deploiement', cle: 'emplacement_deploiement', toujours: false },
  { id: 'echanges', cle: 'interconnexions', toujours: false },
  { id: 'technologies', cle: 'technologies', toujours: false },
  { id: 'donnees_sante', cle: 'contient_donnees_sante', toujours: false }
]

export function presenterFiche(note: NoteDuCoffre, notes: readonly NoteDuCoffre[]): FicheProjet {
  const entete = note.entete ?? {}
  const texte = (cle: string): string | null => textesDe(entete[cle]).map(sansLiens)[0] ?? null
  return {
    note: note.chemin,
    nom: note.nom,
    statut: texte('status') ?? texte('statut'),
    majLe: texte('date_maj'),
    rubriques: RUBRIQUES.map(({ id, cle, toujours }) => ({
      toujours,
      id,
      elements: textesDe(entete[cle]).map((valeur) => elementDe(valeur, notes))
    }))
      .filter(({ toujours, elements }) => toujours || elements.length > 0)
      .map(({ id, elements }) => ({ id, elements }))
  }
}
