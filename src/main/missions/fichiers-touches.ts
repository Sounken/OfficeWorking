import { isAbsolute, resolve } from 'path'

// Résumé des fichiers qu'une mission a touchés : où le prendre (copie de travail nommée par la
// consigne, sinon le projet), comment lancer Git sans exécuter ce que le dépôt configure, et la
// mise en forme bornée. Fonctions pures ; l'exécution est dans `fichiers-touches-acces.ts`.

export const LIGNES_MAX_FICHIERS = 25
export const NON_SUIVIS_MAX = 5

/** Ce que la consigne dit de la copie de travail de la mission. */
export interface IndicationCopie {
  chemin: string | null
  branche: string | null
  base: string | null
}

export interface CopieDeTravail {
  chemin: string
  /** `refs/heads/…` retiré ; `null` pour une copie détachée. */
  branche: string | null
}

/** Où prendre le diff, et contre quoi le comparer. */
export interface CibleDuDiff {
  dossier: string
  /** Référence ou commit de départ (`main`, un sha) : les commits de la branche comptent. `null` :
   *  seulement ce qui n'est pas commité (repli sur le projet). */
  base: string | null
  origine: 'copie' | 'projet'
}

/** Lit la première commande `git worktree add` de la consigne : chemin, branche (`-b`/`-B`) et
 *  point de départ. À défaut, une branche citée entre accents graves après le mot « branche ».
 *  `null` si la consigne n'en dit rien. */
export function indicationDeLaConsigne(consigne: string): IndicationCopie | null {
  // La commande s'arrête au bout de la ligne, à un séparateur de commandes ou à l'accent grave
  // qui ferme le code en Markdown.
  const commande = /git\s+worktree\s+add\s+([^\n;|&)`]+)/i.exec(consigne)
  if (commande) {
    const mots = [...commande[1].matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)]
      .map((m) => m[1] ?? m[2] ?? m[3] ?? '')
      .filter(Boolean)
    const positions: string[] = []
    let branche: string | null = null
    for (let i = 0; i < mots.length; i++) {
      const mot = mots[i]
      if (mot === '-b' || mot === '-B') {
        branche = mots[++i] ?? null
      } else if (mot === '--reason') {
        i++
      } else if (!mot.startsWith('-')) {
        positions.push(mot)
      }
    }
    if (positions[0]) {
      return { chemin: positions[0], branche, base: positions[1] ?? null }
    }
  }
  const citee = /branche\s+`([\w./-]+)`/i.exec(consigne)
  return citee ? { chemin: null, branche: citee[1], base: null } : null
}

/** Copies de travail du dépôt, d'après `git worktree list --porcelain`. */
export function lireCopiesDeTravail(sortie: string): CopieDeTravail[] {
  const copies: CopieDeTravail[] = []
  for (const bloc of sortie.split(/\r?\n\r?\n/)) {
    const lignes = bloc.split(/\r?\n/)
    const chemin = lignes.find((l) => l.startsWith('worktree '))?.slice('worktree '.length)
    if (!chemin) continue
    const ref = lignes.find((l) => l.startsWith('branch '))?.slice('branch '.length)
    copies.push({ chemin, branche: ref ? ref.replace(/^refs\/heads\//, '') : null })
  }
  return copies
}

/** Deux chemins désignent le même dossier (casse ignorée sous Windows). */
export function memeChemin(a: string, b: string): boolean {
  const normaliser = (chemin: string): string => {
    const absolu = resolve(chemin).replace(/\\/g, '/').replace(/\/+$/, '')
    return process.platform === 'win32' ? absolu.toLowerCase() : absolu
  }
  return normaliser(a) === normaliser(b)
}

/** La copie de travail de la mission si la consigne en nomme une **et** que Git la connaît comme
 *  copie du dépôt du projet ; sinon le projet. Un chemin qui n'est pas une copie connue ne fait
 *  pas lancer Git ailleurs. */
export function choisirCible(
  indication: IndicationCopie | null,
  copies: readonly CopieDeTravail[],
  cheminProjet: string,
  baseProjet: string | null
): CibleDuDiff {
  const repli: CibleDuDiff = { dossier: cheminProjet, base: null, origine: 'projet' }
  if (!indication) return repli
  const cheminVise =
    indication.chemin === null
      ? null
      : isAbsolute(indication.chemin)
        ? indication.chemin
        : resolve(cheminProjet, indication.chemin)
  const copie =
    (cheminVise ? copies.find((c) => memeChemin(c.chemin, cheminVise)) : undefined) ??
    (indication.branche ? copies.find((c) => c.branche === indication.branche) : undefined)
  if (!copie || memeChemin(copie.chemin, cheminProjet)) return repli
  return { dossier: copie.chemin, base: indication.base ?? baseProjet, origine: 'copie' }
}

/** Noms des pilotes de filtre configurés, d'après `git config --name-only --get-regexp
 *  '^filter\.'` : `filter.<nom>.<clé>`, le nom pouvant contenir des points. */
export function nomsDesFiltres(sortie: string): string[] {
  const noms = new Set<string>()
  for (const ligne of sortie.split(/\r?\n/)) {
    const cle = ligne.trim()
    if (!cle.toLowerCase().startsWith('filter.')) continue
    const dernierPoint = cle.lastIndexOf('.')
    if (dernierPoint <= 'filter.'.length) continue
    noms.add(cle.slice('filter.'.length, dernierPoint))
  }
  return [...noms]
}

/** Réglages qui neutralisent ce que Git exécuterait pendant un diff ou un `ls-files` : moniteur
 *  du système de fichiers, diff externe, et chaque filtre (clean, smudge, process). Les noms de
 *  filtre viennent de la configuration elle-même : on ne peut pas les vider sans les nommer. Un dépôt où
 *  un agent a écrit ces réglages ferait sinon exécuter sa commande par le moteur, hors des
 *  garde-fous des séances. `--no-ext-diff` et `--no-textconv` complètent sur la ligne du diff. */
export function reglagesNeutres(filtres: readonly string[]): string[] {
  const reglages = ['core.fsmonitor=', 'diff.external=', 'core.quotepath=false']
  for (const nom of filtres) {
    // `-c` coupe au premier `=` : un tel nom ne serait pas neutralisé, on ne lance pas Git.
    if (nom.includes('=')) throw new Error(`filtre Git au nom illisible (${nom}).`)
    reglages.push(
      `filter.${nom}.clean=`,
      `filter.${nom}.smudge=`,
      `filter.${nom}.process=`,
      // Un filtre « requis » et vidé ferait échouer le diff au lieu de le laisser passer.
      `filter.${nom}.required=false`
    )
  }
  return reglages.flatMap((reglage) => ['-c', reglage])
}

export const OPTIONS_STAT = ['--stat=160', '--no-color', '--no-ext-diff', '--no-textconv']

/** Le résumé joint au compte rendu : la liste des fichiers bornée, la ligne de total de Git, puis
 *  les fichiers nouveaux que Git ne suit pas encore. `null` si rien n'a changé. */
export function mettreEnForme(
  cible: CibleDuDiff,
  stat: string,
  nonSuivis: readonly string[]
): string | null {
  const lignes = stat.split(/\r?\n/).filter((l) => l.trim() !== '')
  const total = lignes.length > 0 && /changed/.test(lignes[lignes.length - 1]) ? lignes.pop() : null
  if (lignes.length === 0 && nonSuivis.length === 0) return null

  const ou =
    cible.origine === 'copie'
      ? `copie de travail ${cible.dossier}${cible.base ? `, depuis ${cible.base}` : ''}`
      : `projet, modifications non commitées`
  const sortie = [`Fichiers touchés (${ou}) :`]
  sortie.push(...lignes.slice(0, LIGNES_MAX_FICHIERS).map((l) => l.trimEnd()))
  if (lignes.length > LIGNES_MAX_FICHIERS) {
    sortie.push(` … et ${lignes.length - LIGNES_MAX_FICHIERS} autres fichiers`)
  }
  if (total) sortie.push(total.trimEnd())
  if (nonSuivis.length > 0) {
    const cites = nonSuivis.slice(0, NON_SUIVIS_MAX).join(', ')
    const reste =
      nonSuivis.length > NON_SUIVIS_MAX ? ` et ${nonSuivis.length - NON_SUIVIS_MAX} autres` : ''
    sortie.push(` ${nonSuivis.length} fichier(s) non suivi(s) : ${cites}${reste}`)
  }
  return sortie.join('\n')
}
