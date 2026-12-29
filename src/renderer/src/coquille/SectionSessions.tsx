import { useMatch } from 'react-router'
import { Plus } from 'lucide-react'
import { BarriereErreur } from '@renderer/components/BarriereErreur'
import { useMaintenant } from '@renderer/lib/dates'
import { LigneFil } from './LigneFil'
import { BoutonSection, TitreSection } from './TitreSection'
import { useSessions } from './useSessions'

/** Au-dessus des projets : les discussions qui portent sur tous à la fois. */
export function SectionSessions(): React.JSX.Element {
  const { sessions, nouvelle } = useSessions()
  const maintenant = useMaintenant()
  const filOuvert = useMatch('/fil/:filId')?.params.filId

  return (
    <section aria-labelledby="titre-sessions" className="mt-4 flex shrink-0 flex-col">
      <TitreSection id="titre-sessions" titre="Sessions">
        <BoutonSection
          libelle="Nouvelle session, sur tous les projets"
          icone={Plus}
          onClick={() => void nouvelle()}
        />
      </TitreSection>
      {/* Au-delà de cinq, la liste défile : elle ne pousse pas les projets hors de la colonne. */}
      {sessions.length > 0 && (
        <ul className="max-h-[164px] space-y-px overflow-y-auto px-2">
          {sessions.map((fil) => (
            <BarriereErreur key={fil.id} zone="Cette session" compacte element="li">
              <LigneFil
                fil={fil}
                maintenant={maintenant}
                ouvert={fil.id === filOuvert}
                filOuvert={filOuvert}
              />
            </BarriereErreur>
          ))}
        </ul>
      )}
    </section>
  )
}
