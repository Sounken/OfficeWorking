import { useEffect, useState, type FormEvent } from 'react'
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Globe,
  Monitor,
  RotateCw,
  Smartphone,
  SquareDashedMousePointer,
  type LucideIcon
} from 'lucide-react'
import { APPAREILS, PROJET_TRANSVERSE_ID, type EtatVueWeb, type VueWeb } from '@shared/contrat'
import { EtatVide } from '@renderer/components/EtatVide'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { useLancement } from '@renderer/lancement/useLancement'
import { ajouterALaSaisie } from '@renderer/lib/ajout-saisie'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { actionsPanneau } from './etat-panneau'
import { piecesDeLElement } from './element-montre'
import { useVueWeb } from './useVueWeb'
import { ZoneWeb } from './ZoneWeb'

const BOUTON =
  'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert disabled:pointer-events-none disabled:opacity-40 aria-pressed:bg-vert-voile aria-pressed:text-vert-fonce data-[state=open]:bg-fond-survol data-[state=open]:text-texte'

function BoutonBarre({
  libelle,
  icone: Icone,
  ...proprietes
}: { libelle: string; icone: LucideIcon } & React.ComponentProps<'button'>): React.JSX.Element {
  return (
    <button type="button" aria-label={libelle} title={libelle} className={BOUTON} {...proprietes}>
      <Icone aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </button>
  )
}

/** Dans la vue « Page », l'adresse interne ne dit rien : seul le chemin du fichier se lit. */
function adresseLisible(etat: EtatVueWeb): string {
  if (etat.vue === 'navigateur' || !URL.canParse(etat.adresse)) return etat.adresse
  try {
    return decodeURIComponent(new URL(etat.adresse).pathname).replace(/^\/+/, '')
  } catch {
    return ''
  }
}

function ChoixAppareil({
  appareilId,
  onChoisir
}: {
  appareilId: string | null
  onChoisir(id: string | null): void
}): React.JSX.Element {
  const choix: { id: string | null; nom: string; taille: string }[] = [
    { id: null, nom: 'Toute la place', taille: '' },
    ...APPAREILS.map(({ id, nom, largeur, hauteur }) => ({
      id,
      nom,
      taille: `${largeur} × ${hauteur}`
    }))
  ]
  const actuel = choix.find(({ id }) => id === appareilId)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <BoutonBarre
          libelle={`Appareil : ${actuel?.nom ?? 'Toute la place'}`}
          icone={appareilId ? Smartphone : Monitor}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {choix.map(({ id, nom, taille }) => (
          <DropdownMenuItem
            key={id ?? 'aucun'}
            role="menuitemradio"
            aria-checked={id === appareilId}
            onSelect={() => onChoisir(id)}
          >
            <Check
              aria-hidden="true"
              className={cn('size-4', id !== appareilId && 'invisible')}
              strokeWidth={1.75}
            />
            <span className="flex-1">{nom}</span>
            <span className="text-petite text-texte-pale tabular-nums">{taille}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Onglets « Navigateur » et « Page » : la barre, puis la page que dessine le moteur. */
export function OngletWeb({
  projetId,
  filId,
  vue
}: {
  projetId: string
  filId: string
  vue: VueWeb
}): React.JSX.Element {
  const etat = useVueWeb(projetId, vue)
  /** Ce que l'utilisateur est en train de taper ; `null` : l'adresse de la page. */
  const [saisie, setSaisie] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [designation, setDesignation] = useState(false)
  const { navigateur } = window.bureau
  const adresse = etat ? adresseLisible(etat) : ''
  // Une adresse refusée ne se lit plus au-dessus de la page ouverte ensuite.
  const [adresseVue, setAdresseVue] = useState(adresse)
  if (adresse !== adresseVue) {
    setAdresseVue(adresse)
    setErreur(null)
  }

  // Quitter l'onglet ou le fil pendant le choix y met fin : la page retiendrait sinon les clics.
  useEffect(() => {
    if (!designation) return
    return () => void window.bureau.navigateur.renoncer(projetId, vue)
  }, [designation, projetId, vue, filId])

  async function tenter(action: () => Promise<unknown>): Promise<void> {
    setErreur(null)
    try {
      await action()
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }
  function soumettre(evenement: FormEvent<HTMLFormElement>): void {
    evenement.preventDefault()
    const demandee = (saisie ?? adresse).trim()
    if (!demandee) return
    setSaisie(null)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    void tenter(() => navigateur.aller(projetId, demandee))
  }
  function designer(): void {
    if (designation) return void navigateur.renoncer(projetId, vue)
    setDesignation(true)
    void tenter(async () => {
      const element = await navigateur.montrerElement(projetId, vue)
      if (!element) return
      ajouterALaSaisie(filId, piecesDeLElement(element))
      actionsPanneau.elargir(false)
    }).finally(() => setDesignation(false))
  }

  const vide = etat !== null && etat.adresse === '' && !etat.chargement
  const probleme = erreur ?? etat?.erreur
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-0.5 border-b border-bordure-ligne px-2">
        <BoutonBarre
          libelle="Page précédente"
          icone={ArrowLeft}
          disabled={!etat?.peutReculer}
          onClick={() => void navigateur.reculer(projetId, vue)}
        />
        {vue === 'navigateur' && (
          <BoutonBarre
            libelle="Page suivante"
            icone={ArrowRight}
            disabled={!etat?.peutAvancer}
            onClick={() => void navigateur.avancer(projetId, vue)}
          />
        )}
        <BoutonBarre
          libelle="Recharger la page"
          icone={RotateCw}
          disabled={!adresse}
          onClick={() => void navigateur.recharger(projetId, vue)}
        />
        {vue === 'navigateur' ? (
          <form onSubmit={soumettre} className="mx-1 min-w-0 flex-1">
            <input
              aria-label="Adresse"
              value={saisie ?? adresse}
              placeholder="Adresse ou recherche"
              spellCheck={false}
              onFocus={(evenement) => evenement.target.select()}
              onChange={(evenement) => setSaisie(evenement.target.value)}
              onBlur={() => setSaisie(null)}
              onKeyDown={(evenement) => {
                if (evenement.key === 'Escape') evenement.currentTarget.blur()
              }}
              className="h-7 w-full rounded-md border border-transparent bg-fond-page px-3 text-petite text-texte outline-none placeholder:text-texte-pale hover:border-bordure focus:border-bordure-forte focus:bg-surface"
            />
          </form>
        ) : (
          <p title={adresse} className="mx-2 min-w-0 flex-1 truncate text-petite text-texte-doux">
            {adresse}
          </p>
        )}
        <BoutonBarre
          libelle={designation ? 'Ne plus choisir (Échap)' : "Montrer un élément à l'agent"}
          icone={SquareDashedMousePointer}
          aria-pressed={designation}
          disabled={!adresse}
          onClick={designer}
        />
        <ChoixAppareil
          appareilId={etat?.appareilId ?? null}
          onChoisir={(id) => void tenter(() => navigateur.imiter(projetId, vue, id))}
        />
        {vue === 'navigateur' && (
          <BoutonBarre
            libelle="Ouvrir dans le navigateur du poste"
            icone={ExternalLink}
            disabled={!adresse}
            onClick={() => window.open(adresse, '_blank', 'noreferrer')}
          />
        )}
      </div>
      <div
        aria-hidden="true"
        className={cn(
          '-mt-px h-0.5 shrink-0 bg-vert',
          etat?.chargement ? 'animate-pulse' : 'invisible'
        )}
      />
      {probleme && <MessageErreur className="shrink-0 px-4 py-2">{probleme}</MessageErreur>}
      {designation && (
        <p role="status" className="shrink-0 px-4 py-2 text-petite text-texte-doux">
          Cliquez sur l&apos;élément à montrer. Échap pour renoncer.
        </p>
      )}
      {vide && <VueVide projetId={projetId} vue={vue} />}
      {etat && !vide && (
        <ZoneWeb
          projetId={projetId}
          vue={vue}
          appareilId={etat.appareilId}
          couleurHaut={etat.couleurHaut}
          couleurBas={etat.couleurBas}
        />
      )}
    </div>
  )
}

function VueVide({ projetId, vue }: { projetId: string; vue: VueWeb }): React.JSX.Element {
  const { etat } = useLancement(projetId === PROJET_TRANSVERSE_ID ? undefined : projetId)
  if (vue === 'page') {
    return (
      <EtatVide
        className="flex-1"
        icone={AppWindow}
        titre="Aucune page affichée."
        description="Les maquettes que l'agent propose s'affichent ici. Une page du projet s'ouvre aussi depuis l'outil Fichiers."
        action={
          <Button variant="outline" onClick={() => actionsPanneau.montrer('fichiers')}>
            Ouvrir les fichiers
          </Button>
        }
      />
    )
  }
  const adresses = (etat?.enCours ?? []).flatMap(({ nom, adresse }) =>
    adresse ? [{ nom, adresse }] : []
  )
  return (
    <EtatVide
      className="flex-1"
      icone={Globe}
      titre="Aucune page ouverte."
      description="Tapez une adresse, ou lancez le projet avec Run : sa page s'ouvre ici."
      action={
        adresses.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {adresses.map(({ nom, adresse }) => (
              <Button
                key={nom}
                variant="outline"
                onClick={() => void window.bureau.navigateur.aller(projetId, adresse)}
              >
                {nom}
              </Button>
            ))}
          </div>
        )
      }
    />
  )
}
