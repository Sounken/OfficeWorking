import { useId, useState } from 'react'
import { Timer } from 'lucide-react'
import {
  PROJET_TRANSVERSE_ID,
  type Agent,
  type EtatAgent,
  type Message,
  type ReponsesQuestionnaire
} from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { FichiersTouches } from '@renderer/components/FichiersTouches'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { TexteRiche } from '@renderer/components/TexteRiche'
import { apercuTexteSimple } from '@renderer/lib/apercu-texte'
import { dateComplete, horodatage } from '@renderer/lib/dates'
import { formaterCout, formaterDuree } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { BlocPropositions } from './BlocPropositions'
import { BlocQuestionnaire } from './BlocQuestionnaire'
import { CarteChanges } from './CarteChanges'
import { JournalActions } from './JournalActions'
import { LigneTravail } from './LigneTravail'
import { PiecesDuMessage } from './PiecesDuMessage'
import { changementsDuTour } from './resume-tour'

const AGENT_RETIRE: Pick<Agent, 'nom' | 'teinte'> = { nom: 'Agent retiré', teinte: 'ardoise' }

function Heure({ iso, maintenant }: { iso: string; maintenant: number }): React.JSX.Element {
  return (
    <time
      dateTime={iso}
      title={dateComplete(iso)}
      className="text-petite text-texte-pale tabular-nums"
    >
      {horodatage(iso, maintenant)}
    </time>
  )
}

export function MessageUtilisateur({
  message,
  maintenant
}: {
  message: Message
  maintenant: number
}): React.JSX.Element {
  return (
    <article aria-label="Votre message" className="cascade-page flex flex-col items-end gap-2">
      {message.pieces.length > 0 && (
        <PiecesDuMessage filId={message.filId} pieces={message.pieces} />
      )}
      {message.texte && (
        <div className="max-w-[82%] rounded-xl bg-bulle px-4 py-2 leading-relaxed whitespace-pre-wrap text-texte normal-nums [overflow-wrap:anywhere]">
          {message.texte}
        </div>
      )}
      <span className="mr-2">
        <Heure iso={message.date} maintenant={maintenant} />
      </span>
    </article>
  )
}

/** Un retour de mission se lit d'abord en deux lignes ; le texte entier est un geste de lecture.
 *  Les fichiers touchés par la mission, quand le moteur les a joints, ont leur propre ligne
 *  repliée sous le texte. */
export function MessageApplication({
  message,
  maintenant,
  fichiersTouches
}: {
  message: Message
  maintenant: number
  /** Le texte sans le résumé des fichiers touchés, et ce résumé (`separerFichiersTouches`). */
  fichiersTouches?: { texte: string; resume: string } | null
}): React.JSX.Element {
  const [deplie, setDeplie] = useState(false)
  const idTexte = useId()
  const texte = fichiersTouches?.texte ?? message.texte
  const repliable = texte.includes('\n')

  return (
    <aside
      aria-label="Message de l'application"
      className="cascade-page flex flex-col items-center gap-2 text-petite text-texte-pale"
    >
      <div className="flex w-full items-center gap-3">
        <span aria-hidden="true" className="h-px flex-1 bg-bordure-ligne" />
        {repliable && deplie ? (
          <Heure iso={message.date} maintenant={maintenant} />
        ) : (
          <p
            id={idTexte}
            className={cn(
              'max-w-[70%] text-center text-pretty',
              repliable && 'line-clamp-2 [overflow-wrap:anywhere]'
            )}
          >
            {repliable ? apercuTexteSimple(texte) : texte} ·{' '}
            <Heure iso={message.date} maintenant={maintenant} />
          </p>
        )}
        <span aria-hidden="true" className="h-px flex-1 bg-bordure-ligne" />
      </div>
      {repliable && deplie && (
        <div id={idTexte} className="deplier w-full max-w-[70%] text-texte-doux">
          <TexteRiche texte={texte} />
        </div>
      )}
      {repliable && (
        <button
          type="button"
          aria-expanded={deplie}
          aria-controls={idTexte}
          onClick={() => setDeplie(!deplie)}
          className="rounded-sm px-2 py-0.5 text-texte-doux underline-offset-2 hover:text-texte hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {deplie ? 'Replier' : 'Afficher tout le compte rendu'}
        </button>
      )}
      {fichiersTouches && (
        <FichiersTouches
          resume={fichiersTouches.resume}
          className="flex w-full max-w-[70%] flex-col items-center"
        />
      )}
    </aside>
  )
}

interface ProprietesMessageAgent {
  message: Message
  agent: Agent | undefined
  /** État de l'agent quand il est occupé dans ce fil, pour la ligne de travail. */
  etatDansLeFil: EtatAgent | null
  maintenant: number
  /** Les réponses données au questionnaire de ce message, s'il en porte un et qu'on y a répondu. */
  reponses: ReponsesQuestionnaire | undefined
  /** Réponse du chef d'équipe : le temps du tour et celui des missions de l'équipe, en une ligne
   *  sous la réponse. `null` : la durée va dans l'en-tête, à côté du coût. */
  ligneDuree: string | null
}

export function MessageAgent({
  message,
  agent,
  etatDansLeFil,
  maintenant,
  reponses,
  ligneDuree
}: ProprietesMessageAgent): React.JSX.Element {
  const auteur = agent ?? AGENT_RETIRE
  const enCours = message.etat === 'en_cours'
  const { fils } = useMoteur()
  // Une session lit tous les projets : un lien y montre son adresse au lieu de s'ouvrir.
  const deSession = fils.find((fil) => fil.id === message.filId)?.projetId === PROJET_TRANSVERSE_ID

  return (
    <article aria-label={`Réponse de ${auteur.nom}`} className="cascade-page">
      <div className="min-w-0">
        <header className="flex h-6 items-center gap-2">
          <AvatarAgent agent={auteur} taille={20} />
          <span className="text-libelle font-medium text-texte-doux">{auteur.nom}</span>
          <Heure iso={message.date} maintenant={maintenant} />
          {message.coutUsd !== null && (
            <span className="text-petite text-texte-pale" title="Coût de ce tour">
              · {formaterCout(message.coutUsd)}
            </span>
          )}
          {message.duree && ligneDuree === null && (
            <span className="text-petite text-texte-pale tabular-nums" title="Durée de ce tour">
              · {formaterDuree(message.duree.totalMs)}
            </span>
          )}
        </header>

        {message.actions.length > 0 && (
          <JournalActions actions={message.actions} enCours={enCours} />
        )}
        {message.texte && (
          <TexteRiche texte={message.texte} className="mt-1" liensLisibles={deSession} />
        )}
        {!enCours && <CarteChanges fichiers={changementsDuTour(message.actions)} />}
        {message.questionnaire && (
          <BlocQuestionnaire
            filId={message.filId}
            messageId={message.id}
            questionnaire={message.questionnaire}
            reponses={reponses}
          />
        )}
        {message.propositions && (
          <BlocPropositions
            filId={message.filId}
            messageId={message.id}
            propositions={message.propositions}
          />
        )}
        {ligneDuree !== null && !enCours && (
          <p
            className="mt-2 flex items-center gap-2 text-petite text-texte-pale tabular-nums"
            title="Durée du tour, et des missions de l'équipe lancées ou revenues pendant ce tour"
          >
            <Timer aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
            <span className="sr-only">Durée : </span>
            {ligneDuree}
          </p>
        )}

        {enCours && (
          <LigneTravail
            nom={auteur.nom}
            etat={sansDetailRedondant(
              etatDansLeFil ?? { activite: 'travaille', filId: message.filId, detail: null },
              message
            )}
          />
        )}
        {message.etat === 'interrompu' && (
          <p className="mt-2 flex items-center gap-2">
            <PastilleStatut ton="attention">Interrompue</PastilleStatut>
            <span className="text-petite text-texte-doux">
              La réponse s&apos;est arrêtée avant la fin.
            </span>
          </p>
        )}
        {message.etat === 'erreur' && (
          <p className="mt-2 flex items-center gap-2">
            <PastilleStatut ton="danger">Erreur</PastilleStatut>
            <span className="text-petite text-texte-doux">La réponse n&apos;a pas pu aboutir.</span>
          </p>
        )}
      </div>
    </article>
  )
}

/** Le détail de l'agent répète souvent l'action en cours, déjà affichée juste au-dessus. */
function sansDetailRedondant(etat: EtatAgent, message: Message): EtatAgent {
  const enCours = message.actions.findLast((action) => action.etat === 'en_cours')
  const repete =
    enCours?.resume.toLocaleLowerCase('fr-FR') === etat.detail?.toLocaleLowerCase('fr-FR')
  return repete ? { ...etat, detail: null } : etat
}
