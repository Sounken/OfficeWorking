import { EnTetePage } from '@renderer/components/EnTetePage'

export function PageConnexions(): React.JSX.Element {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[1080px] flex-col gap-6 px-10 py-9">
        <EnTetePage titre="Bases de données" />
      </div>
    </div>
  )
}
