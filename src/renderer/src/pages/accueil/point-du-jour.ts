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

/** Les « À décider » d'abord, puis les « Non vérifié », dans l'ordre des missions (les plus
 *  récentes d'abord). */
export function pointsASuivre(missions: readonly MissionDuPoint[]): PointASuivre[] {
  const extraire = (sorte: PointASuivre['sorte']): PointASuivre[] =>
    missions.flatMap((mission) =>
      elementsDeRubrique(mission[sorte] ?? '').map((texte, i) => ({
        cle: `${mission.missionId}-${sorte}-${i}`,
        sorte,
        texte,
        mission
      }))
    )
  return [...extraire('aDecider'), ...extraire('nonVerifie')]
}

/** Rien à dire : aucune mission finie, aucun questionnaire en attente, aucune dépense. */
export function pointVide(point: PointDuJour): boolean {
  return (
    point.missionsFinies.length === 0 &&
    point.questionnairesSansReponse.length === 0 &&
    point.coutHierUsd <= 0
  )
}
