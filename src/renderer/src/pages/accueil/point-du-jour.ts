import type { MissionDuPoint, PointDuJour } from '@shared/contrat'

// Mise en forme du point du jour pour l'accueil. Fonctions pures.

/** Une chose à trancher ou à vérifier, tirée d'un compte rendu. */
export interface PointASuivre {
  cle: string
  sorte: 'aDecider' | 'nonVerifie'
  texte: string
  mission: MissionDuPoint
}

const PUCE = /^\s*(?:[-*+•]|\d+[.)])\s+/

/** Les éléments d'une rubrique : une ligne par puce ; un texte sans puce reste un seul élément,
 *  ses lignes jointes. Les lignes vides sont écartées. */
export function elementsDeRubrique(rubrique: string): string[] {
  const lignes = rubrique.split(/\r?\n/).filter((ligne) => ligne.trim() !== '')
  if (!lignes.some((ligne) => PUCE.test(ligne))) {
    const texte = lignes.map((l) => l.trim()).join(' ')
    return texte ? [texte] : []
  }
  const elements: string[] = []
  for (const ligne of lignes) {
    if (PUCE.test(ligne) || elements.length === 0) elements.push(ligne.replace(PUCE, '').trim())
    else elements[elements.length - 1] += ` ${ligne.trim()}`
  }
  return elements.filter(Boolean)
}

/** Empreinte FNV-1a (32 bits) d'un texte aux espaces normalisés, en hexadécimal. */
function empreinte(texte: string): string {
  let hash = 0x811c9dc5
  for (const caractere of texte.replace(/\s+/g, ' ').trim()) {
    hash ^= caractere.codePointAt(0) ?? 0
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** Clé stable d'un point : la mission, la sorte et le texte, pas son rang dans la rubrique. Un
 *  point garde sa clé si l'extraction des rubriques change ou si un autre point est ajouté. */
export function clePoint(missionId: string, sorte: PointASuivre['sorte'], texte: string): string {
  return `${missionId}:${sorte}:${empreinte(texte)}`
}

/** Les « À décider » d'abord, puis les « Non vérifié », dans l'ordre des missions (les plus
 *  récentes d'abord). Deux points de même texte dans une mission n'en font qu'un : ils auraient
 *  la même clé. */
export function pointsASuivre(missions: readonly MissionDuPoint[]): PointASuivre[] {
  const vues = new Set<string>()
  const extraire = (sorte: PointASuivre['sorte']): PointASuivre[] =>
    missions.flatMap((mission) =>
      elementsDeRubrique(mission[sorte] ?? '').flatMap((texte) => {
        const cle = clePoint(mission.missionId, sorte, texte)
        if (vues.has(cle)) return []
        vues.add(cle)
        return [{ cle, sorte, texte, mission }]
      })
    )
  return [...extraire('aDecider'), ...extraire('nonVerifie')]
}

/** Sépare les points à suivre de ceux que l'utilisateur a classés. */
export function repartirPoints(
  points: readonly PointASuivre[],
  classes: readonly string[]
): { aSuivre: PointASuivre[]; classes: PointASuivre[] } {
  const cles = new Set(classes)
  return {
    aSuivre: points.filter((point) => !cles.has(point.cle)),
    classes: points.filter((point) => cles.has(point.cle))
  }
}

/** Début de message pour confier un point au chef d'équipe : l'utilisateur le complète. */
export function amorceChef(point: PointASuivre, nomAgent: string): string {
  return `À propos de la mission « ${point.mission.titre} » (${nomAgent}) : ${point.texte} — `
}

/** Rien à dire : aucune mission finie, aucun questionnaire en attente, aucune dépense. */
export function pointVide(point: PointDuJour): boolean {
  return (
    point.missionsFinies.length === 0 &&
    point.questionnairesSansReponse.length === 0 &&
    point.coutHierUsd <= 0
  )
}
