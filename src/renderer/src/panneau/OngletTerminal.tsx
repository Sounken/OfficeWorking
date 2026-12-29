import { useState } from 'react'
import { useLancement } from '@renderer/lancement/useLancement'
import { cn } from '@renderer/lib/utils'
import { Terminal } from '@renderer/terminal/Terminal'

/** Onglet « Terminal » : le PowerShell de l'utilisateur dans le dossier du projet, et ce
 *  qu'affiche chaque commande lancée par « Run ». Rien de cela n'est offert aux agents
 *  (`src/main/terminal/`, `src/main/lancement/`). */
export function OngletTerminal({ projetId }: { projetId: string }): React.JSX.Element {
  const { etat } = useLancement(projetId)
  const enCours = etat?.enCours ?? []
  /** Le terminal choisi ; `null` : le PowerShell. Un lancement qui commence se montre de lui-même. */
  const [choisi, setChoisi] = useState<string | null>(null)
  const [vus, setVus] = useState<string[]>([])
  const nouveau = enCours.find(({ terminalId }) => !vus.includes(terminalId))
  if (nouveau) {
    setVus(enCours.map(({ terminalId }) => terminalId))
    setChoisi(nouveau.terminalId)
  }
  const montre = enCours.some(({ terminalId }) => terminalId === choisi) ? choisi : null
  // Ouvert au premier regard, gardé ensuite : suivre un serveur ne demande pas de PowerShell.
  const [shellOuvert, setShellOuvert] = useState(false)
  if (montre === null && !nouveau && etat && !shellOuvert) setShellOuvert(true)

  const choix = [
    { id: null, libelle: 'PowerShell' },
    ...enCours.map(({ nom, terminalId }) => ({ id: terminalId, libelle: nom }))
  ]
  return (
    <div className="flex min-h-0 flex-1 flex-col p-2">
      {enCours.length > 0 && (
        <div role="group" aria-label="Terminal affiché" className="flex shrink-0 gap-1 px-1 pb-1">
          {choix.map(({ id, libelle }) => (
            <button
              key={id ?? 'shell'}
              type="button"
              aria-pressed={montre === id}
              onClick={() => setChoisi(id)}
              className={cn(
                'flex h-7 min-w-0 items-center gap-1.5 rounded-md px-2.5 text-petite focus-visible:outline-2 focus-visible:outline-vert',
                montre === id
                  ? 'bg-fond-page font-medium text-texte'
                  : 'text-texte-doux hover:text-texte'
              )}
            >
              {id && (
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full bg-succes-point"
                />
              )}
              <span className="truncate">{libelle}</span>
            </button>
          ))}
        </div>
      )}
      {shellOuvert && (
        <div hidden={montre !== null} className="flex min-h-0 flex-1 flex-col">
          <Terminal projetId={projetId} className="min-h-0 flex-1" />
        </div>
      )}
      {montre && (
        <Terminal
          key={montre}
          projetId={projetId}
          terminalARejoindre={montre}
          className="min-h-0 flex-1"
        />
      )}
    </div>
  )
}
