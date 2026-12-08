import {
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent
} from 'react'
import { ArrowUp, CircleAlert, Paperclip, Square } from 'lucide-react'
import { useModales } from '@renderer/coquille/useModales'
import { ecrireBrouillon, lireBrouillon } from '@renderer/lib/brouillons'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { RoueCinqHeures } from '@renderer/usage/RoueCinqHeures'
import { PiecesEnAttente } from './PiecesEnAttente'
import {
  ajouterFichiers,
  nommerImageCollee,
  versPiecesAEnvoyer,
  type PieceEnAttente
} from './pieces-en-attente'

interface ProprietesSaisie {
  filId: string
  /** Prénom de l'agent, pour l'invitation à écrire. */
  nomAgent: string
  /** Un tour est en cours : l'envoi attend, le bouton arrête l'agent. */
  tourEnCours: boolean
}

/** Zone de saisie d'un fil : texte, et pièces jointes choisies, collées (une capture d'écran
 *  arrive ainsi) ou déposées. À remonter pour chaque fil : le brouillon est celui du fil ; les
 *  pièces, elles, ne survivent pas au changement de fil. */
export function Saisie({ filId, nomAgent, tourEnCours }: ProprietesSaisie): React.JSX.Element {
  const { actions } = useMoteur()
  const { ouvrirUsage } = useModales()
  const idChamp = useId()
  const idAide = useId()
  const champ = useRef<HTMLTextAreaElement>(null)
  const choixFichiers = useRef<HTMLInputElement>(null)
  const [texte, setTexte] = useState(() => lireBrouillon(filId))
  const [pieces, setPieces] = useState<PieceEnAttente[]>([])
  const [depotEnCours, setDepotEnCours] = useState(false)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [arretEnCours, setArretEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const occupe = tourEnCours || envoiEnCours
  const peutEnvoyer = !occupe && (texte.trim().length > 0 || pieces.length > 0)

  function changer(valeur: string): void {
    setTexte(valeur)
    ecrireBrouillon(filId, valeur)
  }

  function joindre(fichiers: readonly File[]): void {
    if (fichiers.length === 0) return
    const resultat = ajouterFichiers(pieces, fichiers)
    setPieces(resultat.enAttente)
    setErreur(resultat.erreur)
  }

  function retirer(cle: string): void {
    setPieces((actuelles) => actuelles.filter((piece) => piece.cle !== cle))
    // Le bouton retiré emporte le focus : il revient au champ plutôt qu'au haut de la page.
    champ.current?.focus()
  }

  async function envoyer(): Promise<void> {
    if (!peutEnvoyer) return
    const envoye = texte
    const jointes = pieces
    setEnvoiEnCours(true)
    setErreur(null)
    try {
      await actions.envoyer(filId, envoye.trim(), await versPiecesAEnvoyer(jointes))
      // Ce qui a été tapé ou joint pendant l'envoi n'est pas effacé.
      setTexte((actuel) => (actuel === envoye ? '' : actuel))
      setPieces((actuelles) => actuelles.filter((piece) => !jointes.includes(piece)))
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

  /** Une image collée (capture Win+Maj+S, image copiée) devient une pièce jointe. Quand le
   *  presse-papiers porte aussi du texte, c'est le texte qui se colle : Word, par exemple,
   *  y joint une image de la sélection copiée. */
  function surCollage(evenement: ClipboardEvent<HTMLTextAreaElement>): void {
    const fichiers = [...evenement.clipboardData.files]
    if (fichiers.length === 0 || evenement.clipboardData.getData('text/plain') !== '') return
    evenement.preventDefault()
    const maintenant = new Date()
    joindre(fichiers.map((fichier) => nommerImageCollee(fichier, maintenant)))
  }

  function porteDesFichiers(evenement: DragEvent): boolean {
    return evenement.dataTransfer.types.includes('Files')
  }

  function surSurvolDepot(evenement: DragEvent<HTMLDivElement>): void {
    if (!porteDesFichiers(evenement)) return
    evenement.preventDefault()
    evenement.dataTransfer.dropEffect = 'copy'
    setDepotEnCours(true)
  }

  function surSortieDepot(evenement: DragEvent<HTMLDivElement>): void {
    // Passer d'un élément de la zone à un autre n'est pas en sortir.
    if (evenement.currentTarget.contains(evenement.relatedTarget as Node | null)) return
    setDepotEnCours(false)
  }

  function surDepot(evenement: DragEvent<HTMLDivElement>): void {
    if (!porteDesFichiers(evenement)) return
    evenement.preventDefault()
    setDepotEnCours(false)
    joindre([...evenement.dataTransfer.files])
    champ.current?.focus()
  }

  return (
    <form onSubmit={soumettre} className="shrink-0 px-10 pt-1">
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
        <div
          onDragEnter={surSurvolDepot}
          onDragOver={surSurvolDepot}
          onDragLeave={surSortieDepot}
          onDrop={surDepot}
          className={cn(
            'rounded-lg border border-bordure bg-surface transition-[border-color,box-shadow,background-color] duration-(--duree-etat) focus-within:border-bordure-forte focus-within:shadow-[var(--anneau-saisie)]',
            depotEnCours && 'border-vert bg-vert-voile focus-within:border-vert'
          )}
        >
          {pieces.length > 0 && <PiecesEnAttente pieces={pieces} onRetirer={retirer} />}
          <label htmlFor={idChamp} className="sr-only">
            Message à {nomAgent}
          </label>
          <div className="flex items-end gap-2 pr-2">
            <textarea
              ref={champ}
              id={idChamp}
              aria-describedby={idAide}
              autoFocus
              rows={1}
              value={texte}
              onChange={(evenement) => changer(evenement.target.value)}
              onKeyDown={surTouche}
              onPaste={surCollage}
              placeholder={`Écrire à ${nomAgent}…`}
              className="block max-h-[calc(8lh+1.5rem)] min-h-[calc(1lh+1.5rem)] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-3 pl-4 leading-normal text-texte outline-none field-sizing-content placeholder:text-texte-pale"
            />
            {/* Haut d'une ligne du champ : les boutons restent centrés sur sa dernière ligne
                quand le texte s'allonge. Les ajouts (fichiers, plus tard la voix) précèdent le
                bouton plein. */}
            <div className="flex h-[calc(1lh+1.5rem)] shrink-0 items-center gap-1.5 leading-normal">
              <RoueCinqHeures onOuvrirLeDetail={ouvrirUsage} />
              <input
                ref={choixFichiers}
                type="file"
                multiple
                hidden
                onChange={(evenement) => {
                  joindre([...(evenement.target.files ?? [])])
                  // Vidé pour qu'un même fichier puisse être choisi de nouveau.
                  evenement.target.value = ''
                }}
              />
              <button
                type="button"
                aria-label="Joindre des fichiers"
                title="Joindre des fichiers"
                onClick={() => choixFichiers.current?.click()}
                className="inline-flex size-8 items-center justify-center rounded-full text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
              >
                <Paperclip aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </button>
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
        {/* La ligne d'aide garde sa place même vide : la saisie ne saute pas quand un tour
            commence. */}
        <p id={idAide} className="h-5 truncate px-4 pt-1 text-petite leading-4 text-texte-pale">
          {depotEnCours
            ? 'Déposez les fichiers pour les joindre au message.'
            : tourEnCours
              ? "Une réponse est en cours. Vous pouvez préparer la suite, ou l'arrêter."
              : ''}
        </p>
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
