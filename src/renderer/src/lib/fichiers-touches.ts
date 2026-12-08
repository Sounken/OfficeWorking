import type { Message, Mission } from '@shared/contrat'

// Lecture, côté interface, du résumé « fichiers touchés » qu'une mission reçoit à sa fin
// (`src/main/missions/fichiers-touches.ts`). Fonctions pures.

/** Le nombre de fichiers touchés d'après le résumé : la ligne de total de Git (« 3 files
 *  changed »), ou à défaut les lignes de fichiers, plus les fichiers non suivis. `null` quand le
 *  résumé ne le dit pas (Git indisponible). */
export function nombreDeFichiersTouches(resume: string): number | null {
  const lignes = resume.split(/\r?\n/)
  const total = lignes.map((l) => /^\s*(\d+) files? changed/.exec(l)).find(Boolean)
  const autres = lignes.map((l) => /…\s*et (\d+) autres fichiers/.exec(l)).find(Boolean)
  const fichiers = lignes.filter((l) => /\s\|\s/.test(l)).length
  const suivis = total ? Number(total[1]) : fichiers + (autres ? Number(autres[1]) : 0)
  const nonSuivis = lignes.map((l) => /^\s*(\d+) fichier\(s\) non suivi\(s\)/.exec(l)).find(Boolean)
  const nombre = suivis + (nonSuivis ? Number(nonSuivis[1]) : 0)
  return nombre > 0 ? nombre : null
}

/** « 3 fichiers touchés », « 1 fichier touché », ou « Fichiers touchés » quand le nombre est
 *  inconnu. */
export function libelleFichiersTouches(resume: string): string {
  const nombre = nombreDeFichiersTouches(resume)
  if (nombre === null) return 'Fichiers touchés'
  return nombre > 1 ? `${nombre} fichiers touchés` : '1 fichier touché'
}

/** Le retour de mission d'un message de l'application, séparé du résumé des fichiers touchés
 *  que le moteur lui ajoute à la fin (`annonceDeRetour`). Le message ne porte pas l'identifiant de
 *  sa mission : on reconnaît le résumé d'une mission partie de ce fil. `null` sinon. */
export function separerFichiersTouches(
  message: Pick<Message, 'filId' | 'texte'>,
  missions: readonly Mission[]
): { texte: string; resume: string } | null {
  for (const mission of missions) {
    const resume = mission.fichiersTouches
    if (!resume || mission.filOrigineId !== message.filId) continue
    const suffixe = `\n\n${resume}`
    if (message.texte.endsWith(suffixe)) {
      return { texte: message.texte.slice(0, -suffixe.length), resume }
    }
  }
  return null
}
