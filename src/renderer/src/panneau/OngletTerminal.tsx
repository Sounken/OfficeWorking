import { Terminal } from '@renderer/terminal/Terminal'

/** Onglet « Terminal » : un PowerShell à l'utilisateur, ouvert dans le dossier du projet. Il
 *  n'est jamais offert aux agents (`src/main/terminal/`). */
export function OngletTerminal({ projetId }: { projetId: string }): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col p-2">
      <Terminal projetId={projetId} className="min-h-0 flex-1" />
    </div>
  )
}
