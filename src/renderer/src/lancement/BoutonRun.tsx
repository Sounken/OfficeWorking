import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Globe, Play, Settings2, Square, SquareTerminal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { actionsPanneau } from '@renderer/panneau/etat-panneau'
import { DialogueLancement } from './DialogueLancement'
import { pageAOuvrir } from './page-a-ouvrir'
import { useLancement } from './useLancement'

const PARTIE =
  'inline-flex h-7 items-center rounded-sm transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:outline-vert disabled:opacity-50'

/** Lance le projet sur ce poste, montre ce qu'il écrit, puis sa page dès qu'elle répond. */
export function BoutonRun({
  projetId,
  filId,
  nomProjet
}: {
  projetId: string
  /** Le fil où il est montré : c'est lui que la colonne marque tant que le projet tourne. */
  filId: string
  nomProjet: string
}): React.JSX.Element {
  const { etat, erreur: erreurLecture } = useLancement(projetId)
  const [reglage, setReglage] = useState(false)
  const [enAction, setEnAction] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  /** Lancé d'ici : sa page s'ouvre. Un projet qui tournait déjà ne prend pas le panneau. */
  const attendue = useRef(false)
  const enCours = etat?.enCours ?? []
  const tourne = enCours.length > 0
  const page = etat && pageAOuvrir(etat)
  const adresse = page?.adresse
  const definitive = page?.definitive

  useEffect(() => {
    if (!adresse || !attendue.current) return
    // Ouverte pour de bon : une commande qui s'arrête plus tard ne change plus la page.
    if (definitive) attendue.current = false
    void window.bureau.navigateur.aller(projetId, adresse)
    actionsPanneau.montrer('navigateur')
  }, [projetId, adresse, definitive])

  async function basculer(): Promise<void> {
    if (!etat) return
    setErreur(null)
    if (!tourne && etat.commandes.length === 0) return setReglage(true)
    setEnAction(true)
    attendue.current = !tourne
    try {
      if (tourne) await window.bureau.lancement.arreter(projetId)
      else {
        await window.bureau.lancement.demarrer(projetId, filId)
        actionsPanneau.montrer('terminal')
      }
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnAction(false)
    }
  }

  const probleme = erreur ?? erreurLecture
  const libelle = tourne ? `Arrêter ${nomProjet}` : `Lancer ${nomProjet} sur ce poste`
  return (
    <>
      {probleme && (
        <span
          role="alert"
          title={probleme}
          className="max-w-[220px] truncate text-petite text-danger-texte"
        >
          {probleme}
        </span>
      )}
      <div className="flex shrink-0 items-center rounded-md border border-bordure p-px">
        <button
          type="button"
          aria-label={libelle}
          title={libelle}
          disabled={!etat || enAction}
          onClick={() => void basculer()}
          className={cn(PARTIE, 'gap-2 px-2 text-libelle font-medium text-texte')}
        >
          {tourne ? (
            <Square
              aria-hidden="true"
              className="size-3 fill-current text-danger-texte"
              strokeWidth={0}
            />
          ) : (
            <Play
              aria-hidden="true"
              className="size-3.5 fill-current text-vert-fonce"
              strokeWidth={0}
            />
          )}
          {tourne ? 'Stop' : 'Run'}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Ce que lance Run"
              title="Ce que lance Run"
              className={cn(PARTIE, 'w-6 justify-center text-texte-doux')}
            >
              <ChevronDown aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            {enCours.map(({ nom, adresse: page }) =>
              page ? (
                <DropdownMenuItem
                  key={nom}
                  onSelect={() => {
                    void window.bureau.navigateur.aller(projetId, page)
                    actionsPanneau.montrer('navigateur')
                  }}
                >
                  <Globe strokeWidth={1.75} />
                  <span className="min-w-0 flex-1 truncate">Ouvrir {nom}</span>
                  <span className="shrink-0 text-petite text-texte-pale">
                    {page.replace(/^https?:\/\//, '')}
                  </span>
                </DropdownMenuItem>
              ) : null
            )}
            {tourne && (
              <>
                <DropdownMenuItem onSelect={() => actionsPanneau.montrer('terminal')}>
                  <SquareTerminal strokeWidth={1.75} />
                  Voir le terminal
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onSelect={() => setReglage(true)}>
              <Settings2 strokeWidth={1.75} />
              Régler les commandes…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {etat && reglage && (
        <DialogueLancement etat={etat} nomProjet={nomProjet} onFermer={() => setReglage(false)} />
      )}
    </>
  )
}
