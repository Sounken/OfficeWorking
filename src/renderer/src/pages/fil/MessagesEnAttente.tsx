import { useState } from 'react'
import { Clock, CornerDownRight, Paperclip, X } from 'lucide-react'
import type { FileDAttente, MessageEnAttente } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'

interface ProprietesMessagesEnAttente {
  filId: string
  file: FileDAttente
  /** Un tour est en cours : « Envoyer maintenant » remet le message à l'agent, qui le lit à sa
   *  prochaine étape ; sans tour, le message part aussitôt. */
  tourEnCours: boolean
}

const CLASSE_BOUTON_ICONE =
  'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-vert disabled:pointer-events-none disabled:opacity-40'

/** Ce que dit le bouton « Envoyer maintenant », et pourquoi il est éteint quand il l'est. */
function envoiImmediat(
  message: MessageEnAttente,
  tourEnCours: boolean
): { possible: boolean; titre: string } {
  if (!tourEnCours) return { possible: true, titre: 'Envoyer maintenant, avant les autres' }
  if (message.pasPendantLeTour) return { possible: false, titre: message.pasPendantLeTour }
  return {
    possible: true,
    titre: "Envoyer maintenant : l'agent le lit à sa prochaine étape, sans arrêter son travail"
  }
}

/** Les messages envoyés pendant une réponse, sous le fil : ils partent un par un, dans l'ordre,
 *  et se retirent tant qu'ils ne sont pas partis. Chacun peut aussi partir tout de suite : pendant
 *  la réponse, l'agent le lit à sa prochaine étape. Une file en pause (réponse arrêtée ou en
 *  erreur) ne part pas seule : l'utilisateur l'envoie ou retire ses messages. */
export function MessagesEnAttente({
  filId,
  file,
  tourEnCours
}: ProprietesMessagesEnAttente): React.JSX.Element {
  const { actions } = useMoteur()
  const [erreur, setErreur] = useState<string | null>(null)
  /** Message dont l'envoi immédiat est en route : son bouton ne se rappuie pas. */
  const [enRoute, setEnRoute] = useState<string | null>(null)

  async function agir(action: () => Promise<void>): Promise<void> {
    setErreur(null)
    try {
      await action()
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  async function envoyerMaintenant(messageId: string): Promise<void> {
    setEnRoute(messageId)
    try {
      await agir(() => actions.envoyerMaintenant(filId, messageId))
    } finally {
      setEnRoute(null)
    }
  }

  return (
    <section aria-label="Messages en attente" className="fondu shrink-0 px-10 pt-2">
      <div className="mx-auto max-w-[800px]">
        {file.enPause && (
          <div
            role="status"
            className="mb-2 flex items-center justify-between gap-3 px-1 text-libelle text-texte-doux"
          >
            <p>La réponse s&apos;est arrêtée : ces messages ne sont pas partis.</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void agir(() => actions.reprendreLaFile(filId))}
            >
              Envoyer
            </Button>
          </div>
        )}
        <ul className="flex max-h-40 flex-col gap-1.5 overflow-y-auto">
          {file.messages.map((message) => {
            const immediat = envoiImmediat(message, tourEnCours)
            return (
              <li
                key={message.id}
                className="fondu flex items-start gap-2.5 rounded-lg border border-bordure bg-fond-page py-2 pr-1.5 pl-3"
              >
                <Clock
                  aria-hidden="true"
                  className="mt-[0.3em] size-3.5 shrink-0 text-texte-pale"
                  strokeWidth={1.75}
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 leading-snug whitespace-pre-wrap text-texte [overflow-wrap:anywhere]">
                    {message.texte || 'Pièces jointes'}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-petite text-texte-pale">
                    {file.enPause ? 'Pas encore envoyé' : 'En attente'}
                    {message.nomsPieces.length > 0 && (
                      <span className="flex min-w-0 items-center gap-1">
                        <Paperclip
                          aria-hidden="true"
                          className="size-3 shrink-0"
                          strokeWidth={1.75}
                        />
                        <span className="truncate">{message.nomsPieces.join(', ')}</span>
                      </span>
                    )}
                  </p>
                </div>
                {/* Éteint, le bouton garde sa bulle : la raison se lit au survol. */}
                <span title={immediat.titre} className="shrink-0">
                  <button
                    type="button"
                    aria-label={`Envoyer maintenant. ${immediat.titre}`}
                    disabled={!immediat.possible || enRoute === message.id}
                    onClick={() => void envoyerMaintenant(message.id)}
                    className={CLASSE_BOUTON_ICONE}
                  >
                    <CornerDownRight aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                  </button>
                </span>
                <button
                  type="button"
                  aria-label="Retirer ce message de la file"
                  title="Retirer"
                  onClick={() => void agir(() => actions.retirerDeLaFile(filId, message.id))}
                  className={CLASSE_BOUTON_ICONE}
                >
                  <X aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                </button>
              </li>
            )
          })}
        </ul>
        {erreur && (
          <p role="alert" className="mt-1.5 px-1 text-libelle text-danger-texte">
            {erreur}
          </p>
        )}
      </div>
    </section>
  )
}
