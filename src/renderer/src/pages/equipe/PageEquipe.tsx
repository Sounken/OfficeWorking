import { useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router'
import { Info, UserPlus } from 'lucide-react'
import type { Agent } from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { EnTetePage } from '@renderer/components/EnTetePage'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { SERRE } from './LigneAgent'
import { LigneAgent } from './LigneAgent'
import { BandeauMisesAJour, ModaleMisesAJour } from './MisesAJourEquipe'
import { ModaleFicheAgent } from './ModaleFicheAgent'
import { useMisesAJourEquipe } from './useMisesAJourEquipe'

// La fiche ouverte vit dans l'adresse : `?agent=<id>` pour modifier, `?creer` pour créer. Deux
// paramètres plutôt qu'une valeur réservée, qu'un prénom pourrait reprendre.
const PARAMETRE_AGENT = 'agent'
const PARAMETRE_CREATION = 'creer'

const ENTETE_COLONNE =
  'h-10 px-4 text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase shadow-[inset_0_-1px_0_var(--bordure-ligne)]'

export function PageEquipe(): React.JSX.Element {
  const { equipe, actions } = useMoteur()
  const [parametres, setParametres] = useSearchParams()
  // L'agent reste connu pendant la fermeture de la confirmation : son prénom ne disparaît pas
  // du titre en plein fondu.
  const [aSupprimer, setASupprimer] = useState<Agent | null>(null)
  const [confirmationOuverte, setConfirmationOuverte] = useState(false)
  const { misesAJour, accepter, refuser } = useMisesAJourEquipe()
  const [misesAJourOuvertes, setMisesAJourOuvertes] = useState(false)
  // La liste se ferme d'elle-même quand la dernière décision est prise.
  const listeOuverte = misesAJourOuvertes && misesAJour.length > 0

  const agentOuvert = equipe.find((agent) => agent.id === parametres.get(PARAMETRE_AGENT))
  const creation = parametres.has(PARAMETRE_CREATION)
  const chef = equipe.find((agent) => agent.estChef)

  return (
    <div className="h-full overflow-y-auto">
      <div className="@container mx-auto flex max-w-[1440px] flex-col gap-6 px-10 py-9">
        <EnTetePage
          className="cascade-page"
          titre="Équipe"
          description="Chaque agent a un rôle et une manière de réagir fixes : il n'a pas de mémoire d'une séance à l'autre."
          actions={
            <Button onClick={() => setParametres({ [PARAMETRE_CREATION]: '' })}>
              <UserPlus strokeWidth={1.75} />
              Nouvel agent
            </Button>
          }
        />

        {misesAJour.length > 0 && (
          <BandeauMisesAJour
            nombre={misesAJour.length}
            rang={1}
            onOuvrir={() => setMisesAJourOuvertes(true)}
          />
        )}

        <section
          aria-label="Membres de l'équipe"
          // `clip` et non `hidden` : les coins restent ronds sans créer de zone de défilement,
          // et l'en-tête du tableau reste collé en haut de la page qui défile.
          className="cascade-page overflow-clip rounded-lg border border-bordure bg-surface"
          style={{ '--rang': 1 } as CSSProperties}
        >
          {/* Largeurs portées par les en-têtes (et non un `colgroup`) : la colonne de la
              description disparaît quand la page est étroite, et sa phrase passe sous le prénom
              (`LigneAgent`). Sans cela, elle tombait à zéro et les en-têtes se chevauchaient. */}
          <table className="w-full table-fixed border-separate border-spacing-0 text-left">
            <thead className="sticky top-0 z-10 bg-surface">
              <tr>
                <th scope="col" className={`${ENTETE_COLONNE} @4xl:w-[220px]`}>
                  Agent
                </th>
                <th scope="col" className={`${ENTETE_COLONNE} hidden @4xl:table-cell`}>
                  Quand faire appel à lui
                </th>
                {/* Assez large pour « Sonnet 5.6 » et « Très élevé » sans coupure. */}
                <th scope="col" className={cn(ENTETE_COLONNE, SERRE, 'w-[136px] @4xl:w-[152px]')}>
                  Modèle
                </th>
                <th scope="col" className={cn(ENTETE_COLONNE, SERRE, 'w-[156px]')}>
                  Effort
                </th>
                <th scope="col" className={cn(ENTETE_COLONNE, SERRE, 'w-[120px] @4xl:w-[156px]')}>
                  En ce moment
                </th>
                <th scope="col" className={`${ENTETE_COLONNE} w-[88px]`}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {equipe.map((agent) => (
                <LigneAgent
                  key={agent.id}
                  agent={agent}
                  onModifier={() => setParametres({ [PARAMETRE_AGENT]: agent.id })}
                  onSupprimer={() => {
                    setASupprimer(agent)
                    setConfirmationOuverte(true)
                  }}
                />
              ))}
            </tbody>
          </table>
        </section>

        <div
          className="cascade-page flex flex-col gap-1.5 text-libelle text-texte-doux"
          style={{ '--rang': 2 } as CSSProperties}
        >
          <p className="flex items-start gap-2">
            <Info
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-texte-pale"
              strokeWidth={1.75}
            />
            Plus d&apos;effort réfléchit mieux sur une tâche difficile, mais répond plus lentement
            et consomme plus. Un modèle qui ne connaît pas le niveau demandé prend le plus proche en
            dessous.
          </p>
          {chef && (
            <p className="pl-6">
              Vous pouvez aussi demander à {chef.nom}, le chef d&apos;équipe, dans un fil, de créer
              ou de modifier un agent : il présente la fiche et attend votre accord.
            </p>
          )}
        </div>
      </div>

      <ModaleFicheAgent
        ouverte={creation || agentOuvert !== undefined}
        agent={creation ? null : (agentOuvert ?? null)}
        onFermer={() => setParametres({}, { replace: true })}
      />

      <ModaleMisesAJour
        ouverte={listeOuverte}
        onOuvertureChange={setMisesAJourOuvertes}
        misesAJour={misesAJour}
        onAccepter={accepter}
        onRefuser={refuser}
      />

      <Confirmation
        ouverte={confirmationOuverte}
        onOuvertureChange={setConfirmationOuverte}
        titre={`Supprimer ${aSupprimer?.nom ?? 'cet agent'} de l'équipe ?`}
        description="Sa fiche et ses consignes sont effacées de ce poste. Cette action ne s'annule pas."
        libelleAction="Supprimer"
        onConfirmer={async () => {
          if (aSupprimer) await actions.supprimerAgent(aSupprimer.id)
        }}
      />
    </div>
  )
}
