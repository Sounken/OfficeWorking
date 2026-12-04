import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp, CircleAlert, Square } from 'lucide-react'
import { ecrireBrouillon, lireBrouillon } from '@renderer/lib/brouillons'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'

interface ProprietesSaisie {
  filId: string
  /** Prénom de l'agent, pour l'invitation à écrire. */
  nomAgent: string
  /** Un tour est en cours : l'envoi attend, le bouton arrête l'agent. */
  tourEnCours: boolean
}

/** Zone de saisie d'un fil. À remonter pour chaque fil : le brouillon est celui du fil. */
export function Saisie({ filId, nomAgent, tourEnCours }: ProprietesSaisie): React.JSX.Element {
  const { actions } = useMoteur()
  const idChamp = useId()
  const idAide = useId()
  const [texte, setTexte] = useState(() => lireBrouillon(filId))
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [arretEnCours, setArretEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const occupe = tourEnCours || envoiEnCours
  const peutEnvoyer = !occupe && texte.trim().length > 0

  function changer(valeur: string): void {
    setTexte(valeur)
    ecrireBrouillon(filId, valeur)
  }

  async function envoyer(): Promise<void> {
    if (!peutEnvoyer) return
    const envoye = texte
    setEnvoiEnCours(true)
    setErreur(null)
    try {
      await actions.envoyer(filId, envoye.trim())
      // Ce qui a été tapé pendant l'envoi n'est pas effacé.
      setTexte((actuel) => (actuel === envoye ? '' : actuel))
      if (lireBrouillon(filId) === envoye) ecrireBrouillon(filId, '')
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnvoiEnCours(false)
    }
  }

  async function arreter(): Promise<void> {
    setArretEnCours(true)
    setErreur(null)
    try {
      await actions.interrompre(filId)
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setArretEnCours(false)
    }
  }

  function soumettre(evenement: FormEvent): void {
    evenement.preventDefault()
    void envoyer()
  }

  function surTouche(evenement: KeyboardEvent<HTMLTextAreaElement>): void {
    if (evenement.key !== 'Enter' || evenement.shiftKey || evenement.nativeEvent.isComposing) return
    evenement.preventDefault()
    void envoyer()
  }

  return (
    <form onSubmit={soumettre} className="shrink-0 px-10 pt-1 pb-5">
      <div className="mx-auto max-w-[800px]">
        {erreur && (
          <p
            role="alert"
            className="fondu mb-2 flex items-start gap-2 px-1 text-libelle text-danger-texte"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {erreur}
          </p>
        )}
        <div className="rounded-lg border border-bordure bg-surface transition-[border-color,box-shadow] duration-(--duree-etat) focus-within:border-bordure-forte focus-within:shadow-[var(--anneau-saisie)]">
          <label htmlFor={idChamp} className="sr-only">
            Message à {nomAgent}
          </label>
          <textarea
            id={idChamp}
            aria-describedby={idAide}
            autoFocus
            rows={1}
            value={texte}
            onChange={(evenement) => changer(evenement.target.value)}
            onKeyDown={surTouche}
            placeholder={`Écrire à ${nomAgent}…`}
            className="block max-h-[calc(8lh+1rem)] min-h-[calc(1lh+1rem)] w-full resize-none overflow-y-auto bg-transparent px-4 pt-3 pb-1 leading-normal text-texte outline-none field-sizing-content placeholder:text-texte-pale"
          />
          <div className="flex items-center justify-between gap-3 pt-1 pr-2.5 pb-2.5 pl-4">
            <p id={idAide} className="truncate text-petite text-texte-pale">
              {tourEnCours
                ? "Une réponse est en cours. Vous pouvez préparer la suite, ou l'arrêter."
                : 'Entrée pour envoyer, Maj+Entrée pour aller à la ligne.'}
            </p>
            {tourEnCours ? (
              <BoutonRond libelle="Arrêter" disabled={arretEnCours} onClick={arreter}>
                <Square aria-hidden="true" className="size-3 fill-current" strokeWidth={0} />
              </BoutonRond>
            ) : (
              <BoutonRond libelle="Envoyer" type="submit" disabled={!peutEnvoyer}>
                <ArrowUp aria-hidden="true" className="size-4" strokeWidth={2} />
              </BoutonRond>
            )}
          </div>
        </div>
      </div>
    </form>
  )
}

interface ProprietesBoutonRond {
  libelle: string
  type?: 'button' | 'submit'
  disabled: boolean
  onClick?(): void
  children: React.ReactNode
}

/** Le bouton plein de l'écran : envoyer, ou arrêter l'agent. */
function BoutonRond({
  libelle,
  type = 'button',
  disabled,
  onClick,
  children
}: ProprietesBoutonRond): React.JSX.Element {
  return (
    <button
      type={type}
      aria-label={libelle}
      title={libelle}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-vert text-sur-vert transition-[background-color,scale,opacity] duration-(--duree-etat) ease-out hover:bg-vert-fonce focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert active:scale-95 active:duration-(--duree-pression)',
        'disabled:cursor-default disabled:bg-bordure-forte disabled:text-surface'
      )}
    >
      {children}
    </button>
  )
}
