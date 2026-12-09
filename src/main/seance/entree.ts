import type { SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { randomUUID } from 'node:crypto'

// L'entrée d'un tour : ce que l'agent reçoit de l'utilisateur pendant le tour. La question qui
// lance le tour, puis les messages « envoyés maintenant ». Claude Code range un message reçu
// pendant le tour dans sa file et le lit entre deux étapes (après les résultats d'outils, avant
// l'appel suivant au modèle) : le tour continue, sans être arrêté. Un message arrivé trop tard
// pour l'être (le tour concluait) ouvre un tour de plus dans la même séance, que la séance
// attend avant de rendre la main.
//
// Claude Code dit quels messages il a lus par leur identifiant (`user_message_uuids`), sur les
// messages qui suivent leur lecture et sur le résultat : c'est là que l'entrée apprend qu'un
// message remis est lu. La question elle-même est suivie ainsi : une séance reprise peut d'abord
// conclure un tour qui n'est pas le sien (avis d'une tâche de fond de la séance précédente),
// dont le résultat ne répond pas à la question.

/** Ce que voit celui qui remet un message : la conduite du fil. */
export interface RemiseDuTour {
  /** Remet le texte à l'agent. Rend l'identifiant de la remise, ou `null` quand le tour ne
   *  prend plus rien (il s'achève ou il est arrêté) : le message doit alors partir autrement. */
  remettre(texte: string): string | null
}

export class EntreeDuTour implements RemiseDuTour {
  private readonly aEnvoyer: SDKUserMessage[] = []
  private reveil: (() => void) | null = null
  /** Le flux est fini : Claude Code termine la séance. */
  private ferme = false
  /** Plus rien n'est remis (tour arrêté), mais le flux reste ouvert : c'est par lui que part
   *  la demande d'arrêt. */
  private refuse = false
  private question: string | null = null
  private questionLue = false
  /** Remis, pas encore lus, dans l'ordre de remise. */
  private readonly nonLus: string[] = []
  /** Lus, mais vus pour la première fois sur le résultat du tour : leur place exacte dans la
   *  réponse est inconnue, ils s'inscrivent après elle. */
  private readonly lusEnFin: string[] = []
  private lues = 0

  /** Le flux à donner au SDK : la question du tour, puis chaque message remis, jusqu'à la
   *  fermeture. */
  flux(question: string): AsyncIterable<SDKUserMessage> {
    const id = randomUUID()
    this.question = id
    this.pousser(id, question, undefined)
    return this.lire()
  }

  remettre(texte: string): string | null {
    if (this.ferme || this.refuse) return null
    const id = randomUUID()
    // `next` : lu à la prochaine étape du tour, comme un message tapé pendant que Claude Code
    // travaille. `now` interromprait le tour ; `later` attendrait sa fin.
    this.pousser(id, texte, 'next')
    this.nonLus.push(id)
    return id
  }

  /** Relève, parmi les identifiants qu'annonce un message de Claude Code, la question et les
   *  messages remis qu'il vient de lire. Rend ces derniers, dans l'ordre de remise.
   *  `surLeResultat` : l'annonce vient du résultat du tour, un message remis ne se place plus
   *  dans la réponse. */
  noterLus(annonces: readonly string[], surLeResultat = false): string[] {
    if (!this.questionLue && this.question !== null && annonces.includes(this.question)) {
      this.questionLue = true
      this.lues++
    }
    const lus = this.nonLus.filter((id) => annonces.includes(id))
    if (lus.length === 0) return []
    this.lues += lus.length
    this.nonLus.splice(0, this.nonLus.length, ...this.nonLus.filter((id) => !lus.includes(id)))
    if (surLeResultat) {
      this.lusEnFin.push(...lus)
      return []
    }
    return lus
  }

  /** Vrai tant que la question ou un message remis n'a pas été lu : le tour n'est pas fini. */
  get enAttente(): boolean {
    return !this.questionLue || this.nonLus.length > 0
  }

  /** Nombre de messages lus jusqu'ici, question comprise : il avance quand le tour avance. */
  get lectures(): number {
    return this.lues
  }

  get fermee(): boolean {
    return this.ferme || this.refuse
  }

  /** Le tour s'arrête : plus rien n'est remis, le flux reste ouvert jusqu'à `fermer`. */
  refuserLaSuite(): void {
    this.refuse = true
  }

  /** Plus rien n'est remis, le flux s'arrête : Claude Code termine la séance. Rend les
   *  messages remis que l'agent n'a pas lus. Sans effet la seconde fois, sinon de les rendre. */
  fermer(): string[] {
    this.ferme = true
    this.aEnvoyer.length = 0
    this.reveil?.()
    return [...this.nonLus]
  }

  /** Les messages lus que la réponse n'a pas pu placer (voir `noterLus`). */
  lusApresLaReponse(): string[] {
    return [...this.lusEnFin]
  }

  private pousser(
    uuid: ReturnType<typeof randomUUID>,
    texte: string,
    priority: SDKUserMessage['priority'] | undefined
  ): void {
    this.aEnvoyer.push({
      type: 'user',
      uuid,
      parent_tool_use_id: null,
      message: { role: 'user', content: texte },
      ...(priority ? { priority } : {})
    })
    this.reveil?.()
  }

  private async *lire(): AsyncGenerator<SDKUserMessage> {
    for (;;) {
      const suivant = this.aEnvoyer.shift()
      if (suivant) {
        yield suivant
        continue
      }
      if (this.ferme) return
      await new Promise<void>((reveiller) => {
        this.reveil = reveiller
      })
      this.reveil = null
    }
  }
}

/** Les identifiants des messages de l'utilisateur que Claude Code dit avoir lus, sur un message
 *  quelconque. Lus sans se fier au type : le champ ne figure pas sur tous les types de messages
 *  du SDK, alors que Claude Code le donne aussi sur ses messages d'état. */
export function identifiantsLus(message: unknown): string[] {
  if (typeof message !== 'object' || message === null) return []
  const champs = message as Record<string, unknown>
  const liste = champs.user_message_uuids
  if (Array.isArray(liste)) return liste.filter((id): id is string => typeof id === 'string')
  return typeof champs.user_message_uuid === 'string' ? [champs.user_message_uuid] : []
}
