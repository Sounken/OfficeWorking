import type { Agent } from '@shared/contrat'
import { lireFiche, type RepriseDeDepart } from './fiche'
import { ID_CHEF } from './validation'

export interface FicheALire {
  /** Nom du fichier, `.md` compris. */
  fichier: string
  contenu: string
  depart?: RepriseDeDepart
}

export interface FicheEcartee {
  fichier: string
  erreur: string
}

export interface EquipeLue {
  agents: Agent[]
  ecartees: FicheEcartee[]
}

/** Une fiche illisible ne dit pas d'elle-même si elle est celle du chef : son identifiant, ou une
 *  ligne « chef: true » dans ce qui ressemble à son en-tête, suffit à la traiter comme telle. */
function estFicheDuChef(fichier: string, contenu: string): boolean {
  if (fichier.replace(/\.md$/i, '').toLowerCase() === ID_CHEF) return true
  const lignes = contenu.replace(/\r\n?/g, '\n').split('\n')
  const fin = lignes.findIndex((ligne, index) => index > 0 && ligne.trim() === '---')
  const enTete = (fin === -1 ? lignes : lignes.slice(0, fin)).join('\n')
  return /^\s*chef\s*:\s*["']?true\b/im.test(enTete)
}

/**
 * Lit les fiches installées : une fiche mal formée est écartée, les autres se chargent. Sans son
 * chef, l'équipe ne peut ni répondre ni confier de mission : une fiche de chef mal formée lève une
 * erreur qui le dit.
 */
export function lireEquipe(fiches: FicheALire[]): EquipeLue {
  const agents: Agent[] = []
  const ecartees: FicheEcartee[] = []
  for (const { fichier, contenu, depart } of fiches) {
    try {
      agents.push(lireFiche(fichier, contenu, depart))
    } catch (erreur) {
      const message = erreur instanceof Error ? erreur.message : String(erreur)
      if (estFicheDuChef(fichier, contenu)) {
        throw new Error(
          `La fiche du chef d'équipe est mal formée, l'équipe ne peut pas se charger sans lui : ${message} Corrigez le fichier dans le dossier de l'équipe.`,
          { cause: erreur }
        )
      }
      ecartees.push({ fichier, erreur: message })
    }
  }
  return { agents, ecartees }
}
