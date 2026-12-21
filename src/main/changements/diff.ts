import type { FichierModifie, LigneDiff, MorceauDiff, StatutFichier } from '@shared/contrat'

// Lecture d'un diff unifié de Git (`git diff --no-color -M`), en fichiers, morceaux et lignes
// numérotées, pour le panneau « Changes » d'un fil. Règles pures : l'accès à Git est ailleurs
// (`changements.ts`).

/** Au-delà, le diff d'un fichier est coupé : le panneau reste fluide, le reste se lit dans Git. */
export const LIGNES_MAX_PAR_FICHIER = 2000

const ENTETE_MORCEAU = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/

/** Retire les guillemets et les échappements que Git met autour d'un chemin inhabituel. */
function cheminGit(brut: string): string {
  const net = brut.trim()
  if (!net.startsWith('"')) return net
  return net
    .slice(1, -1)
    .replace(/\\(["\\])/g, '$1')
    .replace(/\\t/g, '\t')
}

/** `a/chemin` ou `b/chemin` sans son préfixe ; `null` pour `/dev/null`. */
function sansPrefixe(brut: string): string | null {
  const chemin = cheminGit(brut)
  if (chemin === '/dev/null') return null
  return chemin.replace(/^[ab]\//, '')
}

/** Les deux chemins de la ligne `diff --git a/x b/y`, quand ils ne contiennent pas d'espace
 *  ambigu ; les lignes `---`/`+++` ou `rename from/to` les précisent ensuite. */
function cheminsDeLEntete(ligne: string): { ancien: string; nouveau: string } | null {
  const reste = ligne.slice('diff --git '.length)
  const milieu = reste.indexOf(' b/')
  if (!reste.startsWith('a/') || milieu < 0) return null
  return { ancien: reste.slice(2, milieu), nouveau: reste.slice(milieu + 3) }
}

function nouveauFichier(chemin: string): FichierModifie {
  return {
    chemin,
    ancienChemin: null,
    statut: 'modifie',
    nonSuivi: false,
    binaire: false,
    ajouts: 0,
    suppressions: 0,
    morceaux: [],
    tronque: false
  }
}

/** Lit la sortie de `git diff`. Un fichier sans morceau (binaire, changement de droits seul)
 *  garde sa place, avec ses compteurs à zéro. */
export function analyserDiff(sortie: string): FichierModifie[] {
  const fichiers: FichierModifie[] = []
  let fichier: FichierModifie | null = null
  let morceau: MorceauDiff | null = null
  let ancien = 0
  let nouveau = 0
  /** Fin (nouvelle version) du morceau précédent du fichier, pour compter les lignes sautées. */
  let finPrecedente = 0
  let lignesDuFichier = 0

  for (const ligne of sortie.split(/\r?\n/)) {
    if (ligne.startsWith('diff --git ')) {
      const chemins = cheminsDeLEntete(ligne)
      fichier = nouveauFichier(chemins?.nouveau ?? '')
      if (chemins && chemins.ancien !== chemins.nouveau) fichier.ancienChemin = chemins.ancien
      fichiers.push(fichier)
      morceau = null
      finPrecedente = 0
      lignesDuFichier = 0
      continue
    }
    if (!fichier) continue

    if (!morceau) {
      // En-têtes du fichier, avant son premier morceau.
      if (ligne.startsWith('new file mode')) fichier.statut = 'ajoute'
      else if (ligne.startsWith('deleted file mode')) fichier.statut = 'supprime'
      else if (ligne.startsWith('rename from ')) {
        fichier.statut = 'renomme'
        fichier.ancienChemin = cheminGit(ligne.slice('rename from '.length))
      } else if (ligne.startsWith('rename to ')) {
        fichier.chemin = cheminGit(ligne.slice('rename to '.length))
      } else if (ligne.startsWith('Binary files ') || ligne.startsWith('GIT binary patch')) {
        fichier.binaire = true
      } else if (ligne.startsWith('--- ')) {
        const chemin = sansPrefixe(ligne.slice(4))
        if (chemin && fichier.statut !== 'renomme' && !fichier.chemin) fichier.chemin = chemin
        continue
      } else if (ligne.startsWith('+++ ')) {
        const chemin = sansPrefixe(ligne.slice(4))
        if (chemin) fichier.chemin = chemin
        continue
      }
    }

    const entete = ENTETE_MORCEAU.exec(ligne)
    if (entete) {
      ancien = Number(entete[1])
      nouveau = Number(entete[3])
      const debutNouveau = nouveau
      morceau = {
        entete: ligne,
        sautees: Math.max(0, debutNouveau - 1 - finPrecedente),
        lignes: []
      }
      fichier.morceaux.push(morceau)
      continue
    }
    if (!morceau) continue

    const signe = ligne[0]
    if (signe !== '+' && signe !== '-' && signe !== ' ') continue // « \ No newline at end of file »
    if (signe === '+') fichier.ajouts += 1
    if (signe === '-') fichier.suppressions += 1
    lignesDuFichier += 1
    if (lignesDuFichier > LIGNES_MAX_PAR_FICHIER) {
      fichier.tronque = true
    } else {
      let entree: LigneDiff
      if (signe === '+') entree = { type: 'ajout', ancien: null, nouveau, texte: ligne.slice(1) }
      else if (signe === '-')
        entree = { type: 'suppression', ancien, nouveau: null, texte: ligne.slice(1) }
      else entree = { type: 'contexte', ancien, nouveau, texte: ligne.slice(1) }
      morceau.lignes.push(entree)
    }
    if (signe !== '+') ancien += 1
    if (signe !== '-') nouveau += 1
    finPrecedente = nouveau - 1
  }
  return fichiers
}

/** Un fichier que Git ne suit pas encore, présenté comme un ajout complet. */
export function fichierNonSuivi(
  chemin: string,
  contenu: string | null,
  binaire: boolean
): FichierModifie {
  const fichier = nouveauFichier(chemin)
  fichier.statut = 'ajoute' satisfies StatutFichier
  fichier.nonSuivi = true
  fichier.binaire = binaire
  if (binaire || contenu === null) return fichier
  const lignes = contenu.replace(/\r?\n$/, '').split(/\r?\n/)
  if (contenu === '') return fichier
  fichier.ajouts = lignes.length
  fichier.tronque = lignes.length > LIGNES_MAX_PAR_FICHIER
  fichier.morceaux.push({
    entete: `@@ -0,0 +1,${lignes.length} @@`,
    sautees: 0,
    lignes: lignes
      .slice(0, LIGNES_MAX_PAR_FICHIER)
      .map((texte, index) => ({ type: 'ajout', ancien: null, nouveau: index + 1, texte }))
  })
  return fichier
}

const LIGNE_NUMSTAT = /^(\d+|-)\t(\d+|-)\t/

/** Totaux d'un `git diff --numstat -z`, sans lire les diffs. Un fichier binaire (« - ») compte
 *  pour un fichier, sans lignes. Un renommage est suivi de ses deux chemins, qui sont passés. */
export function lireNumstat(sortie: string): Totaux {
  const total: Totaux = { ajouts: 0, suppressions: 0, fichiers: 0 }
  const morceaux = sortie.split('\0')
  for (let i = 0; i < morceaux.length; i++) {
    const trouve = LIGNE_NUMSTAT.exec(morceaux[i])
    if (!trouve) continue
    total.fichiers += 1
    total.ajouts += Number(trouve[1]) || 0
    total.suppressions += Number(trouve[2]) || 0
    if (morceaux[i].length === trouve[0].length) i += 2
  }
  return total
}

export interface Totaux {
  ajouts: number
  suppressions: number
  fichiers: number
}
