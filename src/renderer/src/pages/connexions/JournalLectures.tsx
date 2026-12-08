import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, Copy } from 'lucide-react'
import type { Agent, LectureBase } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { Button } from '@renderer/components/ui/button'
import { dateComplete, horodatage, useMaintenant } from '@renderer/lib/dates'
import { compter } from '@renderer/lib/format'
import { agentParId } from '@renderer/moteur/selecteurs'

const AGENT_RETIRE: Pick<Agent, 'nom' | 'teinte'> = { nom: 'Agent retiré', teinte: 'ardoise' }

const ENTETE_COLONNE =
  'h-9 px-4 text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase shadow-[inset_0_-1px_0_var(--bordure-ligne)]'
const CELLULE = 'border-b border-bordure-ligne px-4 py-2.5 align-top group-last:border-b-0'

interface ProprietesJournalLectures {
  lectures: LectureBase[]
  equipe: Agent[]
  rang: number
}

/** Les lectures faites par les agents, les plus récentes d'abord. */
export function JournalLectures({
  lectures,
  equipe,
  rang
}: ProprietesJournalLectures): React.JSX.Element {
  const maintenant = useMaintenant()

  return (
    <section
      aria-labelledby="titre-journal-lectures"
      className="cascade-page flex min-w-0 flex-col overflow-hidden rounded-lg border border-bordure bg-surface"
      style={{ '--rang': rang } as CSSProperties}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-5 pt-4 pb-2">
        <h2
          id="titre-journal-lectures"
          className="text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
        >
          Lectures des agents
        </h2>
        <p className="text-petite text-texte-doux">
          {compter(lectures.length, 'lecture', 'lectures')}, les plus récentes d&apos;abord
        </p>
      </header>
      {/* Six lignes visibles, les suivantes défilent sous l'en-tête. */}
      <div className="max-h-[340px] overflow-y-auto">
        <table className="w-full table-fixed border-separate border-spacing-0 text-left">
          <colgroup>
            <col className="w-[132px]" />
            <col className="w-[150px]" />
            <col className="w-[160px]" />
            <col className="w-[84px]" />
            <col />
          </colgroup>
          <thead className="sticky top-0 z-10 bg-surface">
            <tr>
              <th scope="col" className={ENTETE_COLONNE}>
                Date
              </th>
              <th scope="col" className={ENTETE_COLONNE}>
                Agent
              </th>
              <th scope="col" className={ENTETE_COLONNE}>
                Connexion
              </th>
              <th scope="col" className={`${ENTETE_COLONNE} text-right`}>
                Lignes
              </th>
              <th scope="col" className={ENTETE_COLONNE}>
                Requête
              </th>
            </tr>
          </thead>
          <tbody>
            {lectures.map((lecture, index) => (
              <tr key={`${lecture.date}-${index}`} className="group">
                <td className={`${CELLULE} text-libelle text-texte-doux tabular-nums`}>
                  <time dateTime={lecture.date} title={dateComplete(lecture.date)}>
                    {horodatage(lecture.date, maintenant)}
                  </time>
                </td>
                <td className={CELLULE}>
                  <AgentLecteur agent={agentParId(equipe, lecture.agentId) ?? AGENT_RETIRE} />
                </td>
                <td className={`${CELLULE} text-libelle text-texte`}>
                  <span className="block truncate" title={lecture.connexion}>
                    {lecture.connexion}
                  </span>
                </td>
                <td className={`${CELLULE} text-right text-libelle text-texte tabular-nums`}>
                  {lecture.nombreLignes}
                </td>
                <td className={CELLULE}>
                  <Requete texte={lecture.requete} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-bordure-ligne px-5 py-2 text-petite text-texte-pale">
        Les lectures de plus de 30 jours sont effacées automatiquement.
      </p>
    </section>
  )
}

function AgentLecteur({ agent }: { agent: Pick<Agent, 'nom' | 'teinte'> }): React.JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {/* Le prénom suit en clair : l'avatar n'a pas besoin d'être lu une seconde fois. */}
      <span aria-hidden="true" className="contents">
        <AvatarAgent agent={agent} taille={22} />
      </span>
      <span className="truncate text-libelle text-texte" title={agent.nom}>
        {agent.nom}
      </span>
    </span>
  )
}

/** Durée pendant laquelle le bouton montre que la copie a eu lieu. */
const DUREE_CONFIRMATION_COPIE_MS = 1500

function Requete({ texte }: { texte: string }): React.JSX.Element {
  const code = useRef<HTMLElement>(null)
  const [copiee, setCopiee] = useState(false)

  useEffect(() => {
    if (!copiee) return
    const minuterie = setTimeout(() => setCopiee(false), DUREE_CONFIRMATION_COPIE_MS)
    return () => clearTimeout(minuterie)
  }, [copiee])

  function copier(): void {
    navigator.clipboard.writeText(texte).then(
      () => setCopiee(true),
      // Presse-papiers refusé : la requête est sélectionnée, Ctrl+C la copie.
      () => {
        if (code.current) window.getSelection()?.selectAllChildren(code.current)
      }
    )
  }

  return (
    <div className="flex items-start gap-2">
      <code
        ref={code}
        className="line-clamp-3 min-w-0 flex-1 font-mono text-code leading-relaxed break-words whitespace-pre-wrap text-texte"
        title={texte}
      >
        {texte}
      </code>
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={copier}
        aria-label={copiee ? 'Requête copiée' : 'Copier la requête'}
        title={copiee ? 'Copiée' : 'Copier la requête'}
      >
        {copiee ? <Check strokeWidth={1.75} /> : <Copy strokeWidth={1.75} />}
      </Button>
    </div>
  )
}
