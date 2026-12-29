import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CalendarClock, CalendarX2, CircleAlert, Plus } from 'lucide-react'
import {
  AUTOMATISATION_JOURS_SUIVIS,
  type AutomatisationSuivie,
  type SituationAutomatisations
} from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { EnTetePage } from '@renderer/components/EnTetePage'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { Carte, Squelette, ValeurForte } from '@renderer/pages/tableau-de-bord/Carte'
import { ModaleAutomatisation } from './ModaleAutomatisation'
import { ModalePassages } from './ModalePassages'
import { TableauAutomatisations } from './TableauAutomatisations'

// La fenêtre ouverte vit dans l'adresse : `?creer`, `?modifier=<id>` ou `?passages=<id>`.
const PARAMETRE_CREATION = 'creer'
const PARAMETRE_MODIFICATION = 'modifier'
const PARAMETRE_PASSAGES = 'passages'

type Lecture =
  | { etat: 'chargement' }
  | { etat: 'pret'; situation: SituationAutomatisations }
  | { etat: 'erreur'; message: string }

export function PageAutomatisations(): React.JSX.Element {
  const { versionAutomatisations } = useMoteur()
  const [parametres, setParametres] = useSearchParams()
  const [lecture, setLecture] = useState<Lecture>({ etat: 'chargement' })
  const [tentative, setTentative] = useState(0)
  const [erreurAction, setErreurAction] = useState<string | null>(null)
  const [aSupprimer, setASupprimer] = useState<AutomatisationSuivie | null>(null)
  const [confirmationOuverte, setConfirmationOuverte] = useState(false)

  // Relue à chaque changement annoncé par le moteur, y compris ceux que cette page demande.
  useEffect(() => {
    let actif = true
    window.bureau.automatisations.lister().then(
      (situation) => actif && setLecture({ etat: 'pret', situation }),
      (e: unknown) => actif && setLecture({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [versionAutomatisations, tentative])

  const automatisations =
    lecture.etat === 'pret'
      ? [...lecture.situation.automatisations].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
      : []
  const vide = lecture.etat === 'pret' && automatisations.length === 0
  const designee = (parametre: string): AutomatisationSuivie | undefined =>
    automatisations.find(({ id }) => id === parametres.get(parametre))
  const creation = parametres.has(PARAMETRE_CREATION)
  const aModifier = designee(PARAMETRE_MODIFICATION)

  const ouvrirCreation = (): void => setParametres({ [PARAMETRE_CREATION]: '' })
  const fermer = (): void => setParametres({}, { replace: true })

  async function agir(action: Promise<void>): Promise<void> {
    setErreurAction(null)
    try {
      await action
    } catch (e) {
      setErreurAction(messageErreur(e))
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-10 py-9">
        <EnTetePage
          className="cascade-page"
          titre="Automatisations"
          description="Des demandes qui partent toutes seules à un agent, à l'heure que vous choisissez."
          actions={
            automatisations.length > 0 && (
              <Button onClick={ouvrirCreation}>
                <Plus strokeWidth={1.75} />
                Nouvelle automatisation
              </Button>
            )
          }
        />

        {lecture.etat === 'chargement' && (
          <div aria-busy="true" className="flex flex-col gap-6">
            <span className="sr-only">Lecture des automatisations…</span>
            <Squelette className="h-[104px]" />
            <Squelette className="h-[220px]" />
          </div>
        )}

        {lecture.etat === 'erreur' && (
          <EtatVide
            icone={CalendarX2}
            titre="Les automatisations n'ont pas pu être lues."
            description={lecture.message}
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setLecture({ etat: 'chargement' })
                  setTentative((n) => n + 1)
                }}
              >
                Réessayer
              </Button>
            }
          />
        )}

        {vide && (
          <EtatVide
            className="rounded-lg border border-bordure py-12"
            icone={CalendarClock}
            titre="Aucune automatisation"
            description="Par exemple, un point sur un projet chaque matin à 8 h : la demande part toute seule, et la réponse vous attend dans un fil. Par défaut, l'agent ne fait que lire."
            action={
              <Button onClick={ouvrirCreation}>
                <Plus strokeWidth={1.75} />
                Créer une automatisation
              </Button>
            }
          />
        )}

        {erreurAction && (
          <p role="alert" className="flex items-start gap-2 text-libelle text-danger-texte">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {erreurAction}
          </p>
        )}

        {lecture.etat === 'pret' && !vide && (
          <>
            <Chiffres chiffres={lecture.situation.chiffres} />
            <TableauAutomatisations
              automatisations={automatisations}
              actions={{
                lancer: ({ id }) => void agir(window.bureau.automatisations.lancer(id)),
                mettreEnPause: ({ id }) =>
                  void agir(window.bureau.automatisations.mettreEnPause(id)),
                reprendre: ({ id }) => void agir(window.bureau.automatisations.reprendre(id)),
                modifier: ({ id }) => setParametres({ [PARAMETRE_MODIFICATION]: id }),
                historique: ({ id }) => setParametres({ [PARAMETRE_PASSAGES]: id }),
                supprimer: (automatisation) => {
                  setASupprimer(automatisation)
                  setConfirmationOuverte(true)
                }
              }}
            />
          </>
        )}
      </div>

      <ModaleAutomatisation
        ouverte={creation || aModifier !== undefined}
        automatisation={creation ? null : (aModifier ?? null)}
        onFermer={fermer}
      />
      <ModalePassages automatisation={designee(PARAMETRE_PASSAGES)} onFermer={fermer} />

      <Confirmation
        ouverte={confirmationOuverte}
        onOuvertureChange={setConfirmationOuverte}
        titre={`Supprimer l'automatisation « ${aSupprimer?.nom ?? ''} » ?`}
        description="Elle ne partira plus, et la liste de ses passages est effacée. Les fils déjà ouverts restent."
        libelleAction="Supprimer"
        onConfirmer={async () => {
          if (aSupprimer) await window.bureau.automatisations.supprimer(aSupprimer.id)
        }}
      />
    </div>
  )
}

function Chiffres({
  chiffres
}: {
  chiffres: SituationAutomatisations['chiffres']
}): React.JSX.Element {
  return (
    <Carte titre={`${AUTOMATISATION_JOURS_SUIVIS} derniers jours`} rang={1}>
      <div className="grid grid-cols-4 gap-6 px-5 pt-1 pb-5">
        <ValeurForte libelle="Passages" valeur={String(chiffres.total)} unite="" />
        <ValeurForte libelle="Réussis" valeur={String(chiffres.reussis)} unite="" />
        <ValeurForte libelle="En erreur" valeur={String(chiffres.enErreur)} unite="" />
        <ValeurForte libelle="Manqués" valeur={String(chiffres.manques)} unite="" />
      </div>
    </Carte>
  )
}
