import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, CircleAlert, LoaderCircle, Plus, SquareTerminal, X } from 'lucide-react'
import type { Serveur, TerminalDistant } from '@shared/contrat'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { Terminal } from '@renderer/terminal/Terminal'
import { PARAMETRE_TERMINAL, useEcranAffiche, useTerminauxDistants } from './terminaux'

/** Les terminaux que l'utilisateur a ouverts sur ses serveurs, un onglet chacun. */
export function PageTerminaux(): React.JSX.Element {
  const [parametres, setParametres] = useSearchParams()
  const { terminaux, lus, erreur: erreurDeLecture } = useTerminauxDistants()
  const [serveurs, setServeurs] = useState<Serveur[]>([])
  const ecranAffiche = useEcranAffiche()
  const [ouverture, setOuverture] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    let actif = true
    window.bureau.serveurs.lister().then(
      (liste) => actif && setServeurs(liste),
      (e: unknown) => actif && setErreur(messageErreur(e))
    )
    return () => {
      actif = false
    }
  }, [])

  const demande = parametres.get(PARAMETRE_TERMINAL)
  const montre = terminaux.find(({ id }) => id === demande) ?? terminaux.at(-1)
  const montrer = (id: string): void =>
    setParametres({ [PARAMETRE_TERMINAL]: id }, { replace: true })

  /** `remplace` : l'onglet terminé que la nouvelle session relaie. */
  async function ouvrir(
    serveurId: string,
    compteId: string,
    remplace?: TerminalDistant
  ): Promise<void> {
    if (ouverture) return
    setOuverture(true)
    setErreur(null)
    try {
      const resultat = await window.bureau.serveurs.ouvrirTerminal(serveurId, compteId)
      if (resultat.terminal === null) {
        setErreur(resultat.message)
        return
      }
      if (ecranAffiche()) montrer(resultat.terminal.id)
      if (remplace) await window.bureau.serveurs.fermerTerminal(remplace.id)
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setOuverture(false)
    }
  }

  const choix = serveurs
    .toSorted((a, b) => a.nom.localeCompare(b.nom, 'fr'))
    .flatMap((serveur) => serveur.comptes.map((compte) => ({ serveur, compte })))
  const message = erreur ?? erreurDeLecture

  const nouveau = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={montre ? 'ghost' : 'default'}
          size={montre ? 'icon-sm' : 'default'}
          aria-label="Ouvrir un terminal"
          title="Ouvrir un terminal"
          disabled={ouverture || choix.length === 0}
        >
          {ouverture ? (
            <LoaderCircle className="motion-safe:animate-spin" strokeWidth={1.75} />
          ) : (
            <Plus strokeWidth={1.75} />
          )}
          {!montre && 'Ouvrir un terminal'}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
        {choix.map(({ serveur, compte }) => (
          <DropdownMenuItem
            key={compte.id}
            onSelect={() => void ouvrir(serveur.id, compte.id)}
            className="gap-3"
          >
            <span className="font-medium">{serveur.nom}</span>
            <span className="font-mono text-code text-texte-doux">{compte.utilisateur}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 px-4 pb-4">
      <div className="flex shrink-0 items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/serveurs">
            <ArrowLeft strokeWidth={1.75} />
            Serveurs
          </Link>
        </Button>
        <h1 className="sr-only">Terminaux ouverts sur les serveurs</h1>
        {terminaux.length > 0 && (
          <ul aria-label="Terminaux ouverts" className="flex min-w-0 items-center gap-1">
            {terminaux.map((terminal) => (
              <OngletDistant
                key={terminal.id}
                terminal={terminal}
                actif={terminal.id === montre?.id}
                onMontrer={() => montrer(terminal.id)}
                onFermer={() => void window.bureau.serveurs.fermerTerminal(terminal.id)}
              />
            ))}
          </ul>
        )}
        {montre && nouveau}
      </div>
      {message && (
        <p role="alert" className="flex shrink-0 items-start gap-2 text-libelle text-danger-texte">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          {message}
        </p>
      )}
      {montre ? (
        <Terminal
          key={montre.id}
          terminalARejoindre={montre.id}
          surReconnexion={() => void ouvrir(montre.serveurId, montre.compteId, montre)}
          className="min-h-0 flex-1 overflow-clip rounded-lg border border-bordure"
        />
      ) : (
        lus && (
          <EtatVide
            className="py-12"
            icone={SquareTerminal}
            titre="Aucun terminal ouvert"
            description="Choisissez un serveur et un compte : la session s'ouvre ici, dans un onglet, et reste ouverte quand vous changez d'écran."
            action={nouveau}
          />
        )
      )}
    </div>
  )
}

function OngletDistant({
  terminal: { serveur, compte, termine },
  actif,
  onMontrer,
  onFermer
}: {
  terminal: TerminalDistant
  actif: boolean
  onMontrer(): void
  onFermer(): void
}): React.JSX.Element {
  return (
    <li
      className={cn(
        'flex h-8 min-w-0 items-center rounded-md transition-colors duration-(--duree-etat)',
        actif ? 'bg-fond-page text-texte' : 'text-texte-doux hover:text-texte'
      )}
    >
      <button
        type="button"
        aria-pressed={actif}
        title={`${compte} sur ${serveur}`}
        onClick={onMontrer}
        className="flex h-full min-w-0 items-center gap-2 rounded-md pl-3 text-libelle focus-visible:outline-2 focus-visible:outline-vert"
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            termine ? 'bg-neutre-point' : 'bg-succes-point'
          )}
        />
        <span className={cn('truncate', actif && 'font-medium')}>{serveur}</span>
        <span className="truncate font-mono text-code text-texte-pale">{compte}</span>
        {termine && <span className="shrink-0 text-petite text-texte-pale">terminé</span>}
      </button>
      <button
        type="button"
        aria-label={`Fermer le terminal ${compte} sur ${serveur}`}
        title="Fermer"
        onClick={onFermer}
        className="mx-1 inline-flex size-5 shrink-0 items-center justify-center rounded-xs text-texte-pale hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
      >
        <X aria-hidden="true" className="size-3" strokeWidth={1.75} />
      </button>
    </li>
  )
}
