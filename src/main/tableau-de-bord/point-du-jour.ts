import type {
  Fil,
  Message,
  Mission,
  MissionDuPoint,
  PointDuJour,
  QuestionnaireEnAttente
} from '@shared/contrat'
import { jourLocal, type TourConsomme } from './synthese'

// Le point du jour : ce qui s'est passé depuis la veille, rassemblé à partir des fichiers de
// l'application, sans aucun appel à Claude. Fonctions pures.

const LONGUEUR_MAX_RUBRIQUE = 1000

/** Rubriques d'un compte rendu (`consignes.ts` : Fait / Preuve / Non vérifié / À décider), et
 *  celles des consignes de mission, qui servent seulement à savoir où une rubrique s'arrête. */
type CleRubrique = 'autre' | 'fait' | 'nonVerifie' | 'aDecider'

const RUBRIQUES: { cle: CleRubrique; nom: string }[] = [
  { cle: 'nonVerifie', nom: String.raw`non[ -]v[ée]rifi[ée]e?s?` },
  { cle: 'aDecider', nom: String.raw`[àa] d[ée]cider|ce que l'utilisateur doit d[ée]cider` },
  { cle: 'fait', nom: String.raw`faits?|ce qui est fait` },
  {
    cle: 'autre',
    nom: String.raw`preuves?|ce qui est v[ée]rifi[ée]|v[ée]rifi[ée]e?s?`
  },
  { cle: 'autre', nom: String.raw`reste [àa] faire|ce qui reste|reste` }
]

/** Une ligne d'en-tête : décoration Markdown facultative (titre, puce, numéro, gras), le nom de la
 *  rubrique, une précision entre parenthèses facultative, puis un séparateur suivi du contenu, ou
 *  rien. « Fait le ménage » n'est pas un en-tête : ni séparateur, ni fin de ligne après le nom. */
const ENTETE = new RegExp(
  String.raw`^\s*(?:#{1,6}\s*)?(?:>\s*)?(?:[-*+•]\s+|\d+[.)]\s+)?(?:\*\*|__)?\s*(` +
    RUBRIQUES.map((r) => `(?:${r.nom})`).join('|') +
    String.raw`)(?:\s*\([^)]*\))?\s*(?:\*\*|__)?\s*([:—–-])?\s*(?:\*\*|__)?\s*(.*)$`,
  'iu'
)

const VIDE = /^(?:rien|aucune?|néant|neant|ras|n\/a|—|–|-)\.?$/iu

function cleDeLEntete(nom: string): CleRubrique {
  for (const rubrique of RUBRIQUES) {
    if (new RegExp(`^(?:${rubrique.nom})$`, 'iu').test(nom)) return rubrique.cle
  }
  return 'autre'
}

function lireEntete(ligne: string): { cle: CleRubrique; contenu: string } | null {
  const trouve = ENTETE.exec(ligne)
  if (!trouve) return null
  const [, nom, separateur, contenu] = trouve
  const reste = (contenu ?? '').replace(/(?:\*\*|__)\s*$/, '').trim()
  if (!separateur && reste !== '') return null
  return { cle: cleDeLEntete(nom.trim()), contenu: reste }
}

function nettoyer(lignes: string[]): string | null {
  const texte = lignes.join('\n').trim()
  if (texte === '' || VIDE.test(texte)) return null
  return texte.length <= LONGUEUR_MAX_RUBRIQUE
    ? texte
    : `${texte.slice(0, LONGUEUR_MAX_RUBRIQUE - 1)}…`
}

/** Les rubriques d'un compte rendu : leur contenu, sur la ligne de l'en-tête et les lignes
 *  suivantes jusqu'à la rubrique d'après. La dernière occurrence fait foi (le compte rendu
 *  termine le message). Hors format, vide ou « rien » : `null`, jamais d'erreur. */
function lireRubriques(
  compteRendu: string | null | undefined
): Record<Exclude<CleRubrique, 'autre'>, string | null> {
  const trouvees = {
    fait: null as string | null,
    nonVerifie: null as string | null,
    aDecider: null as string | null
  }
  if (typeof compteRendu !== 'string') return trouvees
  let courante: { cle: CleRubrique; lignes: string[] } | null = null
  const clore = (): void => {
    if (courante && courante.cle !== 'autre') trouvees[courante.cle] = nettoyer(courante.lignes)
  }
  for (const ligne of compteRendu.split(/\r?\n/)) {
    const entete = lireEntete(ligne)
    if (entete) {
      clore()
      courante = { cle: entete.cle, lignes: entete.contenu ? [entete.contenu] : [] }
    } else if (courante) {
      courante.lignes.push(ligne)
    }
  }
  clore()
  return trouvees
}

/** Les rubriques « Non vérifié » et « À décider » d'un compte rendu (`lireRubriques`). */
export function extraireRubriques(compteRendu: string | null | undefined): {
  nonVerifie: string | null
  aDecider: string | null
} {
  const { nonVerifie, aDecider } = lireRubriques(compteRendu)
  return { nonVerifie, aDecider }
}

/** La rubrique « Fait » d'un compte rendu (`lireRubriques`), Markdown compris. */
export function extraireFait(compteRendu: string | null | undefined): string | null {
  return lireRubriques(compteRendu).fait
}

/** Vrai si l'agent a fini son tour en laissant la main à l'utilisateur : un questionnaire, une
 *  proposition à enregistrer, une rubrique « À décider », ou un échec. Une question en texte libre
 *  n'est pas repérée. */
export function attendUneReponse(
  message: Pick<Message, 'auteur' | 'etat' | 'texte' | 'questionnaire' | 'propositions'>
): boolean {
  if (message.auteur.type !== 'agent') return false
  if (message.etat === 'erreur') return true
  if (message.etat !== 'termine') return false
  if (message.propositions?.some(({ etat }) => etat === 'a_valider')) return true
  return Boolean(message.questionnaire) || extraireRubriques(message.texte).aDecider !== null
}

/** Ce que l'utilisateur n'a pas encore vu en répondant : tout ce qui suit son dernier message. */
function depuisSaReponse(messages: readonly Message[]): readonly Message[] {
  return messages.slice(messages.findLastIndex(({ auteur }) => auteur.type === 'utilisateur') + 1)
}

/** Vrai si le fil demande encore quelque chose à l'utilisateur. L'échec d'un passage
 *  d'automatisation ne compte plus quand un autre l'a relayé. */
export function filAttend(messages: readonly Message[]): boolean {
  const recents = depuisSaReponse(messages)
  const passage = recents.findLastIndex(({ debutDePassage }) => debutDePassage)
  return recents.some(
    (message, rang) => attendUneReponse(message) && (message.etat !== 'erreur' || rang > passage)
  )
}

/** Combien de propositions récentes d'un fil attendent d'être enregistrées ou écartées. */
export function propositionsAValider(messages: readonly Message[]): number {
  return depuisSaReponse(messages)
    .flatMap(({ propositions }) => propositions ?? [])
    .filter(({ etat }) => etat === 'a_valider').length
}

/** Les questionnaires d'un fil auxquels personne n'a répondu : ni par un message du fil, ni par
 *  une réponse qui attend son départ dans la file. Un message encore en rédaction n'en fait pas
 *  partie. */
export function questionnairesSansReponse(
  fil: Fil,
  messages: readonly Message[],
  reponseEnFile: (questionnaireId: string) => boolean
): QuestionnaireEnAttente[] {
  const repondus = new Set(
    messages.flatMap((m) =>
      m.reponsesQuestionnaire ? [m.reponsesQuestionnaire.questionnaireId] : []
    )
  )
  return messages.flatMap((message) =>
    message.questionnaire &&
    message.etat !== 'en_cours' &&
    !repondus.has(message.id) &&
    !reponseEnFile(message.id)
      ? [
          {
            filId: fil.id,
            projetId: fil.projetId,
            messageId: message.id,
            date: message.date,
            nombreQuestions: message.questionnaire.questions.length
          }
        ]
      : []
  )
}

export interface DonneesDuPoint {
  missions: readonly Mission[]
  questionnaires: readonly QuestionnaireEnAttente[]
  tours: readonly TourConsomme[]
  maintenant: Date
  /** Clés des points classés par l'utilisateur ; aucune par défaut. */
  pointsClasses?: readonly string[]
}

/** Le point du jour. « Depuis la veille » : depuis minuit (heure du poste) du jour d'avant. */
export function composerPointDuJour(donnees: DonneesDuPoint): PointDuJour {
  const { maintenant } = donnees
  const veille = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() - 1)
  const jourDeLaVeille = jourLocal(veille)

  const missionsFinies: MissionDuPoint[] = donnees.missions
    .flatMap((mission) => {
      if (mission.etat === 'en_cours' || !mission.fin) return []
      if (new Date(mission.fin).getTime() < veille.getTime()) return []
      return [
        {
          missionId: mission.id,
          titre: mission.titre,
          agentId: mission.agentId,
          projetId: mission.projetId,
          etat: mission.etat,
          fin: mission.fin,
          ...extraireRubriques(mission.compteRendu)
        }
      ]
    })
    .sort((a, b) => b.fin.localeCompare(a.fin))

  const coutHierUsd = donnees.tours
    .filter((tour) => jourLocal(new Date(tour.date)) === jourDeLaVeille)
    .reduce((somme, tour) => somme + tour.coutUsd, 0)

  return {
    depuis: veille.toISOString(),
    missionsFinies,
    questionnairesSansReponse: [...donnees.questionnaires].sort((a, b) =>
      a.date.localeCompare(b.date)
    ),
    coutHierUsd,
    pointsClasses: [...(donnees.pointsClasses ?? [])]
  }
}
