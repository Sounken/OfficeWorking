import { useState } from 'react'
import { CircleAlert, Crown, Pencil, Trash2, TriangleAlert } from 'lucide-react'
import { EFFORTS_AGENT, MODELES_AGENT, type Agent } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { LIBELLES_ACTIVITE, TON_ACTIVITE } from '@renderer/components/statuts'
import { Button } from '@renderer/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { messageErreur } from '@renderer/lib/erreurs'
import { presentationAgent } from '@renderer/lib/presentation-agent'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { etatDe } from '@renderer/moteur/selecteurs'
import { LIBELLES_EFFORT, LIBELLES_MODELE } from './libelles'

/** Marges des colonnes de réglage : resserrées quand la page est étroite, pour laisser au prénom
 *  et à la description la place de se lire. */
export const SERRE = 'px-2 @4xl:px-4'

/** Nombre de colonnes du tableau : la ligne d'erreur les couvre toutes. */
export const NOMBRE_COLONNES = 6

type Reglage = Pick<Agent, 'modele'> | Pick<Agent, 'effort'>

interface ProprietesLigneAgent {
  agent: Agent
  onModifier(): void
  onSupprimer(): void
}

/** Un agent de l'équipe, avec ses deux réglages directs : modèle et effort. Damien les règle
 *  lui-même, sans demande d'accord ; chaque choix est enregistré aussitôt. */
export function LigneAgent({
  agent,
  onModifier,
  onSupprimer
}: ProprietesLigneAgent): React.JSX.Element {
  const { etats, actions } = useMoteur()
  const etat = etatDe(etats, agent.id)
  // Le choix en cours d'enregistrement s'affiche tout de suite ; les deux listes restent
  // bloquées jusqu'à la réponse, pour qu'un second choix ne parte pas d'une fiche dépassée.
  const [enregistrement, setEnregistrement] = useState<Reglage | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  const affiche = { ...agent, ...enregistrement }
  const presentation = presentationAgent(agent)
  const avertissements = agent.avertissements ?? []

  async function regler(reglage: Reglage): Promise<void> {
    setEnregistrement(reglage)
    setErreur(null)
    try {
      await actions.enregistrerAgent({ ...agent, ...reglage })
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnregistrement(null)
    }
  }

  const cellule = cn(
    'px-4 py-3 align-middle',
    !erreur && 'border-b border-bordure-ligne group-last:border-b-0'
  )

  return (
    <>
      <tr className="group transition-colors duration-(--duree-etat) hover:bg-fond-survol">
        <td className={cellule}>
          <div className="flex min-w-0 items-center gap-3">
            <AvatarAgent
              agent={agent}
              taille={34}
              activite={etat.activite === 'libre' ? undefined : etat.activite}
            />
            <div className="min-w-0 leading-tight">
              <p className="flex min-w-0 items-center gap-2">
                <span className="truncate font-medium text-texte" title={agent.nom}>
                  {agent.nom}
                </span>
                {agent.estChef && (
                  <span
                    title="Chef d'équipe"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutre-fond px-2 py-px text-petite font-medium text-neutre-texte"
                  >
                    <Crown aria-hidden="true" className="size-3" strokeWidth={1.75} />
                    Chef
                  </span>
                )}
              </p>
              {/* Page étroite : la description passe sous le prénom, sa colonne est masquée. */}
              <div className="mt-1 @4xl:hidden">
                <DescriptionAgent presentation={presentation} avertissements={avertissements} />
              </div>
            </div>
          </div>
        </td>
        <td className={cn(cellule, 'hidden @4xl:table-cell')}>
          <DescriptionAgent presentation={presentation} avertissements={avertissements} />
        </td>
        <td className={cn(cellule, SERRE)}>
          <Select
            value={affiche.modele}
            disabled={enregistrement !== null}
            onValueChange={(valeur) => {
              const modele = MODELES_AGENT.find((possible) => possible === valeur)
              if (modele) void regler({ modele })
            }}
          >
            <SelectTrigger aria-label={`Modèle de ${agent.nom}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODELES_AGENT.map((modele) => (
                <SelectItem key={modele} value={modele}>
                  {LIBELLES_MODELE[modele]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
        <td className={cn(cellule, SERRE)}>
          <Select
            value={affiche.effort}
            disabled={enregistrement !== null}
            onValueChange={(valeur) => {
              const effort = EFFORTS_AGENT.find((possible) => possible === valeur)
              if (effort) void regler({ effort })
            }}
          >
            <SelectTrigger aria-label={`Effort de ${agent.nom}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EFFORTS_AGENT.map((effort) => (
                <SelectItem key={effort} value={effort}>
                  {LIBELLES_EFFORT[effort]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
        <td className={cn(cellule, SERRE)}>
          <PastilleStatut ton={TON_ACTIVITE[etat.activite]} anime={etat.activite === 'travaille'}>
            {LIBELLES_ACTIVITE[etat.activite]}
          </PastilleStatut>
          {etat.activite !== 'libre' && etat.detail && (
            <p className="mt-1 truncate text-petite text-texte-doux" title={etat.detail}>
              {etat.detail}
            </p>
          )}
        </td>
        <td className={cellule}>
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Modifier la fiche de ${agent.nom}`}
              title={`Modifier la fiche de ${agent.nom}`}
              onClick={onModifier}
            >
              <Pencil strokeWidth={1.75} />
            </Button>
            {agent.estChef ? (
              // Même place que le bouton de suppression : les colonnes restent alignées.
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    aria-label={`${agent.nom} est le chef d'équipe : il ne se supprime pas.`}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-texte-pale opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
                  >
                    <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  </span>
                </TooltipTrigger>
                <TooltipContent>Le chef d&apos;équipe ne se supprime pas.</TooltipContent>
              </Tooltip>
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Supprimer ${agent.nom}`}
                title={`Supprimer ${agent.nom}`}
                onClick={onSupprimer}
              >
                <Trash2 strokeWidth={1.75} />
              </Button>
            )}
          </div>
        </td>
      </tr>
      {erreur && (
        // `colSpan` au plus large : une colonne masquée ne crée pas de cellule vide.
        <tr className="group">
          <td
            colSpan={NOMBRE_COLONNES}
            className="border-b border-bordure-ligne px-4 pb-3 group-last:border-b-0"
          >
            <p role="alert" className="fondu flex items-start gap-2 text-libelle text-danger-texte">
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
                strokeWidth={1.75}
              />
              {erreur}
            </p>
          </td>
        </tr>
      )}
    </>
  )
}

/** Ce pour quoi on fait appel à l'agent, et ce qui cloche dans sa fiche. Affiché dans sa
 *  colonne quand la page est large, sous le prénom sinon. */
function DescriptionAgent({
  presentation,
  avertissements
}: {
  presentation: string
  avertissements: string[]
}): React.JSX.Element {
  return (
    <>
      {/* Le rôle ouvre la description : il n'a pas de ligne à lui. */}
      <p className="line-clamp-2 text-libelle text-texte-doux" title={presentation}>
        {presentation}
      </p>
      {avertissements.length > 0 && (
        <ul className="mt-1 space-y-0.5">
          {avertissements.map((phrase) => (
            <li key={phrase} className="flex items-start gap-1.5 text-petite text-attention-texte">
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0"
                strokeWidth={1.75}
              />
              <span className="line-clamp-2" title={phrase}>
                <span className="sr-only">Avertissement : </span>
                {phrase}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
