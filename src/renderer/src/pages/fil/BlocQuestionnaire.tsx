import { useId, useState } from 'react'
import { Check, Send } from 'lucide-react'
import {
  QUESTIONNAIRE_COMMENTAIRE_MAX,
  type Questionnaire,
  type QuestionQuestionnaire,
  type ReponseQuestion,
  type ReponsesQuestionnaire
} from '@shared/contrat'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { Button } from '@renderer/components/ui/button'
import { AideChamp, Checkbox, Textarea } from '@renderer/components/ui/champs'
import { RadioGroup, RadioGroupOption } from '@renderer/components/ui/radio-group'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'

const LIGNE_OPTION =
  'flex cursor-pointer items-center gap-3 rounded-md border border-bordure px-3 py-2 transition-colors duration-(--duree-etat) hover:border-bordure-forte hover:bg-fond-survol has-[[data-state=checked]]:border-vert has-[[data-state=checked]]:bg-vert-voile'

/** Les réponses de départ : l'option recommandée de chaque question est cochée, sans commentaire. */
function reponsesParDefaut(questionnaire: Questionnaire): ReponseQuestion[] {
  return questionnaire.questions.map((question) => ({
    choix: question.options.flatMap((option, rang) => (option.recommandee ? [rang] : [])),
    commentaire: ''
  }))
}

interface ProprietesBlocQuestionnaire {
  filId: string
  /** Identifiant du message du chef qui porte le questionnaire. */
  messageId: string
  questionnaire: Questionnaire
  /** Les réponses déjà données, s'il y en a : le bloc est alors en lecture seule. */
  reponses: ReponsesQuestionnaire | undefined
}

/** Les décisions que le chef d'équipe demande, à remplir d'un coup : une question numérotée à la
 *  fois, la recommandation cochée d'avance, un commentaire libre par question. Une fois envoyé,
 *  le bloc ne bouge plus et montre ce qui a été répondu. */
export function BlocQuestionnaire({
  filId,
  messageId,
  questionnaire,
  reponses
}: ProprietesBlocQuestionnaire): React.JSX.Element {
  const { actions } = useMoteur()
  const [saisie, setSaisie] = useState<ReponseQuestion[]>(() => reponsesParDefaut(questionnaire))
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  // Entre l'envoi et l'arrivée du message de réponse dans le fil (ou son départ de la file).
  const [envoyees, setEnvoyees] = useState<ReponseQuestion[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  const donnees = reponses?.reponses ?? envoyees
  const nombre = questionnaire.questions.length

  function changer(rang: number, changement: Partial<ReponseQuestion>): void {
    setSaisie((courante) =>
      courante.map((reponse, i) => (i === rang ? { ...reponse, ...changement } : reponse))
    )
  }

  async function envoyer(): Promise<void> {
    setErreur(null)
    setEnvoiEnCours(true)
    try {
      await actions.repondreQuestionnaire(filId, messageId, saisie)
      setEnvoyees(saisie)
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnvoiEnCours(false)
    }
  }

  return (
    <section
      aria-label={donnees ? 'Questionnaire répondu' : 'Questionnaire à remplir'}
      className="mt-3 overflow-hidden rounded-lg border border-bordure bg-surface"
    >
      <header className="flex items-center justify-between gap-3 border-b border-bordure-ligne bg-fond-page px-4 py-2.5">
        <h3 className="text-libelle font-semibold text-texte">
          {nombre > 1 ? `${nombre} décisions à prendre` : 'Une décision à prendre'}
        </h3>
        {donnees ? (
          <PastilleStatut ton="succes">Réponses envoyées</PastilleStatut>
        ) : (
          <span className="text-petite text-texte-doux">
            Les recommandations sont cochées d&apos;avance
          </span>
        )}
      </header>

      <ol className="divide-y divide-bordure-ligne">
        {questionnaire.questions.map((question, rang) => (
          <li key={rang} className="px-4 py-3.5">
            {donnees ? (
              <QuestionRepondue
                numero={rang + 1}
                question={question}
                reponse={donnees[rang] ?? { choix: [], commentaire: '' }}
              />
            ) : (
              <QuestionAFaire
                numero={rang + 1}
                question={question}
                reponse={saisie[rang] ?? { choix: [], commentaire: '' }}
                desactivee={envoiEnCours}
                surChangement={(changement) => changer(rang, changement)}
              />
            )}
          </li>
        ))}
      </ol>

      {!donnees && (
        <footer className="flex items-center justify-between gap-3 border-t border-bordure-ligne px-4 py-3">
          <div className="min-w-0 flex-1">
            {erreur && <AideChamp erreur>{erreur}</AideChamp>}
          </div>
          <Button onClick={() => void envoyer()} disabled={envoiEnCours}>
            <Send aria-hidden="true" strokeWidth={1.75} />
            {envoiEnCours ? 'Envoi…' : 'Envoyer les réponses'}
          </Button>
        </footer>
      )}
    </section>
  )
}

function EnTeteQuestion({
  numero,
  intitule,
  id
}: {
  numero: number
  intitule: string
  id: string
}): React.JSX.Element {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="mt-px inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-vert-voile text-petite font-semibold text-vert-fonce tabular-nums"
      >
        {numero}
      </span>
      <p id={id} className="min-w-0 flex-1 pt-px font-medium text-texte [overflow-wrap:anywhere]">
        <span className="sr-only">Question {numero} : </span>
        {intitule}
      </p>
    </div>
  )
}

interface ProprietesQuestionAFaire {
  numero: number
  question: QuestionQuestionnaire
  reponse: ReponseQuestion
  desactivee: boolean
  surChangement(changement: Partial<ReponseQuestion>): void
}

function QuestionAFaire({
  numero,
  question,
  reponse,
  desactivee,
  surChangement
}: ProprietesQuestionAFaire): React.JSX.Element {
  const id = useId()
  const idIntitule = `${id}-intitule`

  function basculer(rang: number, coche: boolean): void {
    const sans = reponse.choix.filter((choisi) => choisi !== rang)
    surChangement({ choix: coche ? [...sans, rang].sort((a, b) => a - b) : sans })
  }

  return (
    <div>
      <EnTeteQuestion numero={numero} intitule={question.intitule} id={idIntitule} />

      <div className="mt-2.5 pl-9">
        {question.choixMultiple ? (
          <div role="group" aria-labelledby={idIntitule} className="grid gap-2">
            {question.options.map((option, rang) => (
              <label key={rang} className={LIGNE_OPTION}>
                <Checkbox
                  checked={reponse.choix.includes(rang)}
                  disabled={desactivee}
                  onCheckedChange={(valeur) => basculer(rang, valeur === true)}
                />
                <LibelleOption libelle={option.libelle} recommandee={option.recommandee} />
              </label>
            ))}
          </div>
        ) : (
          <RadioGroup
            aria-labelledby={idIntitule}
            value={reponse.choix[0] === undefined ? '' : String(reponse.choix[0])}
            disabled={desactivee}
            onValueChange={(valeur) => surChangement({ choix: [Number(valeur)] })}
          >
            {question.options.map((option, rang) => (
              <label key={rang} className={LIGNE_OPTION}>
                <RadioGroupOption
                  value={String(rang)}
                  className="group inline-flex size-[18px] shrink-0 items-center justify-center rounded-full border border-bordure-forte bg-surface data-[state=checked]:border-vert"
                >
                  <span
                    aria-hidden="true"
                    className="hidden size-2 rounded-full bg-vert group-data-[state=checked]:block"
                  />
                </RadioGroupOption>
                <LibelleOption libelle={option.libelle} recommandee={option.recommandee} />
              </label>
            ))}
          </RadioGroup>
        )}

        <Textarea
          aria-label={`Commentaire sur la question ${numero} (facultatif)`}
          placeholder="Précision ou commentaire (facultatif)"
          rows={2}
          maxLength={QUESTIONNAIRE_COMMENTAIRE_MAX}
          disabled={desactivee}
          value={reponse.commentaire}
          onChange={(e) => surChangement({ commentaire: e.target.value })}
          className="mt-2.5 min-h-0"
        />
      </div>
    </div>
  )
}

function LibelleOption({
  libelle,
  recommandee
}: {
  libelle: string
  recommandee: boolean
}): React.JSX.Element {
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-texte">
      <span className="[overflow-wrap:anywhere]">{libelle}</span>
      {recommandee && <PastilleStatut ton="succes">Recommandé</PastilleStatut>}
    </span>
  )
}

function QuestionRepondue({
  numero,
  question,
  reponse
}: {
  numero: number
  question: QuestionQuestionnaire
  reponse: ReponseQuestion
}): React.JSX.Element {
  const id = useId()
  const choisies = reponse.choix.flatMap((rang) => {
    const option = question.options[rang]
    return option ? [option] : []
  })

  return (
    <div>
      <EnTeteQuestion numero={numero} intitule={question.intitule} id={id} />
      <div className="mt-2 pl-9">
        {choisies.length === 0 ? (
          <p className="text-libelle text-texte-pale">Aucun choix</p>
        ) : (
          <ul aria-labelledby={id} className="grid gap-1.5">
            {choisies.map((option) => (
              <li key={option.libelle} className="flex items-start gap-2 text-texte">
                <Check
                  aria-hidden="true"
                  className={cn('mt-[0.3em] size-3.5 shrink-0 text-vert')}
                  strokeWidth={2.5}
                />
                <span className="[overflow-wrap:anywhere]">{option.libelle}</span>
              </li>
            ))}
          </ul>
        )}
        {reponse.commentaire && (
          <p className="mt-2 rounded-md bg-fond-page px-3 py-2 text-libelle leading-relaxed whitespace-pre-wrap text-texte-doux [overflow-wrap:anywhere]">
            {reponse.commentaire}
          </p>
        )}
      </div>
    </div>
  )
}
