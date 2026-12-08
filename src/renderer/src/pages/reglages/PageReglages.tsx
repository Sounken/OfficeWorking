import { EnTetePage } from '@renderer/components/EnTetePage'
import { BlocApparence } from './BlocApparence'
import { BlocMiseAJour } from './BlocMiseAJour'

export function PageReglages(): React.JSX.Element {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[1080px] flex-col gap-6 px-10 py-9">
        <EnTetePage titre="Réglages" />
        <BlocApparence />
        <BlocMiseAJour />
      </div>
    </div>
  )
}
