import { useLayoutEffect, useRef, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import type { DemandeAccord, MotifAccord, ReponseAccord } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { Button } from '@renderer/components/ui/button'
import { compter } from '@renderer/lib/format'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'

const LIBELLES_MOTIF: Record<MotifAccord, string> = {
  suppression: 'Suppression',
  base_de_donnees: 'Base de données',
  interface_hors_mission: "Modification d'écran non demandée",
  serveur: 'Commande sur un serveur',
  site: 'Navigation sur un site',
  equipe: "Changement de l'équipe",
  regle_du_poste: 'Règle du poste'
}

/** Une carte qui vient d'arriver sous le pointeur ne prend pas encore de clic : le second clic d'un
 *  double-clic sur « Accorder » accorderait la demande suivante sans qu'elle ait été lue. */
const DELAI_AVANT_CLIC_MS = 600

/** Les demandes d'accord en attente, en tête du contenu : visibles depuis tous les écrans, et
 *  sans rien couvrir. Un agent reste bloqué tant que la demande n'a pas de réponse. Sans demande,
 *  rien ne s'affiche. */
export function DemandesAccord(): React.JSX.Element | null {
  const { accords } = useMoteur()
  if (accords.length === 0) return null

  return (
    <section
      aria-labelledby="titre-demandes-accord"
      className="shrink-0 border-b border-bordure bg-attention-fond"
    >
      <h2
        id="titre-demandes-accord"
        className="flex items-center gap-2 px-4 pt-2.5 text-libelle font-semibold text-attention-texte"
      >
        <ShieldAlert aria-hidden="true" className="size-4" strokeWidth={1.75} />
        {compter(accords.length, 'accord attendu', 'accords attendus')}
        <span className="font-normal">
          — {accords.length > 1 ? 'ces agents sont bloqués' : 'cet agent est bloqué'} tant que vous
          n&apos;avez pas répondu.
        </span>
      </h2>
      <ul className="max-h-[42vh] space-y-2 overflow-y-auto px-4 py-2.5">
        {accords.map((demande, position) => (
          <li key={demande.id}>
            <CarteDemande demande={demande} position={position} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function CarteDemande({
  demande,
  position
}: {
  demande: DemandeAccord
  position: number
}): React.JSX.Element {
  const { equipe, projets, actions } = useMoteur()
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const placeeA = useRef(0)
  useLayoutEffect(() => {
    placeeA.current = performance.now()
  }, [position])
  const agent = agentParId(equipe, demande.agentId)
  const projet = projets.find((p) => p.id === demande.projetId)

  async function repondre(reponse: ReponseAccord): Promise<void> {
    if (performance.now() - placeeA.current < DELAI_AVANT_CLIC_MS) return
    setEnCours(true)
    setErreur(null)
    try {
      // La carte disparaît par l'événement `accord_resolu`.
      await actions.repondreAccord(demande.id, reponse)
    } catch (echec) {
      setErreur(messageErreur(echec))
      setEnCours(false)
    }
  }

  return (
    <article
      aria-label={`Demande de ${agent?.nom ?? 'un agent'}`}
      className="flex items-start gap-3 rounded-lg border border-bordure bg-surface px-3.5 py-3"
    >
      {agent ? (
        <AvatarAgent agent={agent} taille={32} activite="attend_accord" />
      ) : (
        <span aria-hidden="true" className="size-8 shrink-0 rounded-md bg-neutre-fond" />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-petite text-texte-doux">
          <span className="font-medium text-texte">{agent?.nom ?? 'Agent retiré'}</span>
          <span>{projet?.nom ?? 'Projet retiré'}</span>
          <span className="rounded-full bg-attention-fond px-2 py-px text-attention-texte">
            {LIBELLES_MOTIF[demande.motif]}
          </span>
        </p>
        <p className="mt-0.5 text-libelle font-medium text-texte">{demande.resume}</p>
        {demande.detail.trim() !== '' && demande.detail !== demande.resume && (
          <pre
            className={cn(
              'mt-1.5 overflow-auto rounded-md bg-fond-page px-2.5 py-1.5 font-mono text-petite break-all whitespace-pre-wrap select-text',
              // Une commande sur un serveur se lit en entier avant d'être accordée.
              demande.motif === 'serveur' || demande.motif === 'site'
                ? 'text-texte'
                : 'max-h-20 text-texte-doux'
            )}
          >
            {demande.detail}
          </pre>
        )}
        {erreur && (
          <p role="alert" className="mt-1.5 text-petite text-danger-texte">
            {erreur}
          </p>
        )}
        {/* Sous le texte et non à droite : l'incrustation du bureau, que l'on déplace, peut
          recouvrir le bord droit du contenu. */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={enCours} onClick={() => void repondre('autoriser')}>
            Accorder
          </Button>
          {demande.motif === 'interface_hors_mission' && (
            <Button
              size="sm"
              variant="outline"
              disabled={enCours}
              onClick={() => void repondre('autoriser_pour_le_tour')}
            >
              Accorder pour ce tour
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={enCours}
            onClick={() => void repondre('refuser')}
          >
            Refuser
          </Button>
        </div>
      </div>
    </article>
  )
}
