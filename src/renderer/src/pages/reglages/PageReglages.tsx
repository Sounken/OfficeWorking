import { EnTetePage } from '@renderer/components/EnTetePage'
import { BlocAlertes } from './BlocAlertes'
import { BlocApparence } from './BlocApparence'
import { BlocIdentite } from './BlocIdentite'
import { BlocMiseAJour } from './BlocMiseAJour'
import { BlocModeAccord } from './BlocModeAccord'
import { BlocSalonsEtLectures } from './BlocSalonsEtLectures'
import { BlocVerificationPoste } from './BlocVerificationPoste'

/** Une pile de blocs indépendants : chacun lit les réglages et enregistre les siens. Ajouter un
 *  bloc, c'est ajouter une ligne ici. */
export function PageReglages(): React.JSX.Element {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[880px] flex-col gap-6 px-10 py-9">
        <EnTetePage
          className="cascade-page"
          titre="Réglages"
          description="Valables pour tous les projets de ce poste."
        />
        <BlocApparence />
        <BlocIdentite rang={1} />
        <BlocModeAccord rang={2} />
        <BlocAlertes rang={3} />
        <BlocSalonsEtLectures rang={4} />
        <BlocVerificationPoste rang={5} />
        <BlocMiseAJour />
      </div>
    </div>
  )
}
