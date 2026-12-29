import type { Agent, Fil } from '@shared/contrat'
import type { AgentDuTour } from './outils-integres'

/** L'agent tel qu'il travaille dans ce fil. Dans un fil en lecture seule, il est traité comme un
 *  agent en lecture seule, et le chef perd aussi ses outils de chef : confier une mission ou
 *  modifier l'équipe, ce serait écrire par un autre. Un fil disparu donne le moins de droits. */
export function agentPourLeFil(
  agent: Agent,
  fil: Pick<Fil, 'lectureSeule' | 'sansWeb'> | undefined
): AgentDuTour {
  if (fil && !fil.lectureSeule) return agent
  return { ...agent, lectureSeule: true, estChef: false, sansWeb: fil?.sansWeb ?? true }
}

export function consignesDeLectureSeule({ sansWeb }: Pick<Fil, 'sansWeb'>): string {
  return `# Ce fil est en lecture seule
Il a été ouvert par une automatisation de l'utilisateur. Ce qui suit passe avant tes consignes habituelles : tu lis et tu réponds, tu ne modifies rien, tu ne lances aucune commande, tu ne confies pas de mission et tu n'as ni les bases ni les serveurs${sansWeb ? ', ni le web' : ''}. Personne ne te répond pendant le passage : décide avec ce que tu as. Si une action est nécessaire, dis laquelle : l'utilisateur la demandera dans un autre fil.`
}
