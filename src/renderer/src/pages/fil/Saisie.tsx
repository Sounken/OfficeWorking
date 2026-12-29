import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent
} from 'react'
import { Link } from 'react-router'
import type { Agent, ContexteFil, ModeAccord } from '@shared/contrat'
import { commandeDuMessage, commandesSuggerees } from '@shared/commandes-saisie'
import { ArrowUp, CircleAlert, Plus, Shield, ShieldAlert, ShieldCheck, Square } from 'lucide-react'
import { BoutonRond } from '@renderer/components/BoutonRond'
import { useModales } from '@renderer/coquille/useModales'
import { recevoirAjouts } from '@renderer/lib/ajout-saisie'
import { ecrireBrouillon, lireBrouillon } from '@renderer/lib/brouillons'
import { messageErreur } from '@renderer/lib/erreurs'
import { formaterJetons, formaterPourcentage } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { LIBELLES_EFFORT, LIBELLES_MODELE } from '@renderer/pages/equipe/libelles'
import { RoueCinqHeures } from '@renderer/usage/RoueCinqHeures'
import { PiecesEnAttente } from './PiecesEnAttente'
import {
  ajouterFichiers,
  nommerImageCollee,
  versPiecesAEnvoyer,
  type PieceEnAttente
} from './pieces-en-attente'
import { ecrirePiecesEnAttente, lirePiecesEnAttente, retirerPiecesEnvoyees } from './pieces-par-fil'

interface ProprietesSaisie {
  filId: string
  /** Le fil est un salon : les commandes de l'application (`/clear`) n'y existent pas. */
  salon: boolean
  /** Prénom de l'agent, pour l'invitation à écrire. */
  nomAgent: string
  /** Un tour est en cours : le message envoyé entre dans la file d'attente du fil (Ctrl+Entrée
   *  le remet à l'agent tout de suite), et un bouton arrête l'agent. */
  tourEnCours: boolean
  /** Missions confiées depuis ce fil et pas finies : le bouton d'arrêt les arrête aussi, et il
   *  reste là quand elles tournent seules. */
  missionsEnCours: number
  /** Taille du contexte de l'agent après son dernier tour ; absent avant le premier. */
  contexte?: ContexteFil
  /** L'agent du fil : son modèle et son effort s'affichent dans la saisie. */
  agent?: Pick<Agent, 'nom' | 'modele' | 'effort'>
}

/** Ce que fait le bouton d'arrêt, dit sur le bouton. */
function libelleArret(tourEnCours: boolean, missionsEnCours: number): string {
  const missions =
    missionsEnCours === 1 ? 'la mission en cours' : `les ${missionsEnCours} missions en cours`
  if (!tourEnCours) return `Arrêter ${missions}`
  if (missionsEnCours === 0) return 'Arrêter'
  return `Arrêter, avec ${missions}`
}

/** Zone de saisie d'un fil : texte, et pièces jointes choisies, collées (une capture d'écran
 *  arrive ainsi) ou déposées. À remonter pour chaque fil : le brouillon et les pièces sont ceux
 *  du fil, et survivent au changement de fil (pas au rechargement de la fenêtre). */
export function Saisie({
  filId,
  salon,
  nomAgent,
  tourEnCours,
  missionsEnCours,
  contexte,
  agent
}: ProprietesSaisie): React.JSX.Element {
  const { actions, reglages } = useMoteur()
  const { ouvrirUsage } = useModales()
  const idChamp = useId()
  const champ = useRef<HTMLTextAreaElement>(null)
  const choixFichiers = useRef<HTMLInputElement>(null)
  const [texte, setTexte] = useState(() => lireBrouillon(filId))
  const [pieces, setPieces] = useState<PieceEnAttente[]>(() => lirePiecesEnAttente(filId))
  const [depotEnCours, setDepotEnCours] = useState(false)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [arretEnCours, setArretEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  // Les pièces suivent le fil comme le texte : la mémoire du fil les rend au retour.
  useEffect(() => {
    ecrirePiecesEnAttente(filId, pieces)
  }, [filId, pieces])

  const suggestions = salon ? [] : commandesSuggerees(texte)
  const peutEnvoyer = !envoiEnCours && (texte.trim().length > 0 || pieces.length > 0)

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

  // Un élément montré dans le navigateur du panneau rejoint le message ; la fonction lue est la
  // dernière, l'abonnement est posé une fois.
  const derniereJointure = useRef(joindre)
  useEffect(() => {
    derniereJointure.current = joindre
  })
  useEffect(
    () =>
      recevoirAjouts(filId, (fichiers) => {
        derniereJointure.current(fichiers)
        champ.current?.focus()
      }),
    [filId]
  )

  function retirer(cle: string): void {
    setPieces((actuelles) => actuelles.filter((piece) => piece.cle !== cle))
    // Le bouton retiré emporte le focus : il revient au champ plutôt qu'au haut de la page.
    champ.current?.focus()
  }

  /** `maintenant` : pendant un tour, le message est remis à l'agent, qui le lit à sa prochaine
   *  étape ; ce que le tour ne peut pas prendre va en file, qui en dit la raison. */
  async function envoyer(maintenant = false): Promise<void> {
    if (!peutEnvoyer) return
    const envoye = texte
    const jointes = pieces
    const commande = commandeDuMessage(envoye)
    // Une commande de l'application ne part pas à l'agent, et ne prend pas de pièces.
    if (commande && jointes.length > 0) {
      setErreur(`${commande.syntaxe} ne prend pas de pièce jointe.`)
      return
    }
    setEnvoiEnCours(true)
    setErreur(null)
    try {
      if (commande) await actions.viderContexte(filId)
      else {
        await actions.envoyer(
          filId,
          envoye.trim(),
          await versPiecesAEnvoyer(jointes),
          maintenant && tourEnCours
        )
      }
      // Ce qui a été tapé ou joint pendant l'envoi n'est pas effacé.
      setTexte((actuel) => (actuel === envoye ? '' : actuel))
      setPieces((actuelles) => actuelles.filter((piece) => !jointes.includes(piece)))
      // Fil quitté pendant l'envoi : la saisie n'est plus là, la mémoire du fil se vide seule.
      retirerPiecesEnvoyees(filId, jointes)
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

  /** Entrée envoie ; pendant un tour, Ctrl+Entrée envoie maintenant au lieu de mettre en file. */
  function surTouche(evenement: KeyboardEvent<HTMLTextAreaElement>): void {
    if (evenement.key !== 'Enter' || evenement.shiftKey || evenement.nativeEvent.isComposing) return
    evenement.preventDefault()
    void envoyer(evenement.ctrlKey)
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
    <form onSubmit={soumettre} className="shrink-0 px-10 pt-1 pb-4">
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
            '@container rounded-lg border border-bordure bg-surface transition-[border-color,box-shadow,background-color] duration-(--duree-etat) focus-within:border-bordure-forte focus-within:shadow-[var(--anneau-saisie)]',
            depotEnCours && 'border-vert bg-vert-voile focus-within:border-vert'
          )}
        >
          {pieces.length > 0 && <PiecesEnAttente pieces={pieces} onRetirer={retirer} />}
          <label htmlFor={idChamp} className="sr-only">
            Message à {nomAgent}
          </label>
          {/* Le texte a toute la largeur, les réglages et les boutons sont dessous, comme dans
              l'extension Claude Code de VS Code (demande de Damien du 23/12/2026). */}
          <textarea
            ref={champ}
            id={idChamp}
            autoFocus
            rows={1}
            value={texte}
            onChange={(evenement) => changer(evenement.target.value)}
            onKeyDown={surTouche}
            onPaste={surCollage}
            placeholder={`Écrire à ${nomAgent}…`}
            className="barre-fine block max-h-[calc(10lh+1.25rem)] min-h-[calc(1lh+1.25rem)] w-full resize-none overflow-y-auto bg-transparent px-4 pt-3.5 pb-1.5 leading-normal text-texte outline-none field-sizing-content placeholder:text-texte-pale"
          />
          <div className="flex items-center gap-1 px-2 pb-2">
            <button
              type="button"
              aria-label="Joindre des fichiers"
              title="Joindre des fichiers"
              onClick={() => choixFichiers.current?.click()}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
            >
              <Plus aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
            </button>
            <RoueCinqHeures onOuvrirLeDetail={ouvrirUsage} />
            {agent && <ModeleDuTour agent={agent} />}
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              {agent && <ModeDAccord mode={reglages.modeAccord} />}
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
              {(tourEnCours || missionsEnCours > 0) && (
                <BoutonRond
                  libelle={libelleArret(tourEnCours, missionsEnCours)}
                  contour
                  disabled={arretEnCours}
                  onClick={arreter}
                >
                  <Square aria-hidden="true" className="size-3 fill-current" strokeWidth={0} />
                </BoutonRond>
              )}
              <BoutonRond
                libelle={
                  tourEnCours
                    ? "Mettre en file d'attente (Ctrl+Entrée : envoyer maintenant, l'agent le lit à sa prochaine étape)"
                    : 'Envoyer'
                }
                type="submit"
                disabled={!peutEnvoyer}
              >
                <ArrowUp aria-hidden="true" className="size-4" strokeWidth={2} />
              </BoutonRond>
            </div>
          </div>
        </div>
        {suggestions.map((commande) => (
          <button
            key={commande.nom}
            type="button"
            onClick={() => {
              changer(commande.syntaxe)
              champ.current?.focus()
            }}
            className="mt-1.5 block px-1 text-libelle text-texte-pale hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
          >
            <span className="font-medium text-texte-doux">{commande.syntaxe}</span> —{' '}
            {commande.description}
          </button>
        ))}
        {contexte && <IndicateurContexte contexte={contexte} />}
      </div>
    </form>
  )
}

const MODES: Record<ModeAccord, { libelle: string; court: string; icone: typeof Shield }> = {
  automatique: { libelle: 'Accords : automatique', court: 'Auto', icone: Shield },
  tout_sauf_sensible: {
    libelle: 'Accords : demander pour le sensible',
    court: 'Sensible',
    icone: ShieldCheck
  },
  demander: { libelle: 'Accords : tout demander', court: 'Tout demander', icone: ShieldAlert }
}

const CLASSES_REGLAGE =
  'inline-flex h-8 min-w-0 items-center gap-1.5 rounded-full px-2 text-petite text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert'

/** Le modèle et l'effort de l'agent. Un clic mène à la page Équipe, où ils se règlent. */
function ModeleDuTour({
  agent
}: {
  agent: Pick<Agent, 'nom' | 'modele' | 'effort'>
}): React.JSX.Element {
  return (
    <Link
      to="/equipe"
      title={`Modèle et effort de ${agent.nom}, réglés dans la page Équipe`}
      className={CLASSES_REGLAGE}
    >
      <span className="truncate">{LIBELLES_MODELE[agent.modele]}</span>
      <span className="hidden text-texte-pale @min-[380px]:inline">
        {LIBELLES_EFFORT[agent.effort]}
      </span>
    </Link>
  )
}

/** Le mode d'accord. Un clic mène aux Réglages, où il se choisit. */
function ModeDAccord({ mode }: { mode: ModeAccord }): React.JSX.Element {
  const { libelle, court, icone: Icone } = MODES[mode]
  return (
    <Link to="/reglages" aria-label={libelle} title={libelle} className={CLASSES_REGLAGE}>
      <Icone aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
      <span className="hidden @min-[460px]:inline">{court}</span>
    </Link>
  )
}

/** Sous la saisie, discret : de quoi décider d'ouvrir un nouveau fil. Le pourcentage n'est
 *  donné que si Claude Code a annoncé la fenêtre du modèle. */
function IndicateurContexte({ contexte }: { contexte: ContexteFil }): React.JSX.Element {
  const part =
    contexte.fenetre === null
      ? null
      : formaterPourcentage((contexte.jetons / contexte.fenetre) * 100)
  return (
    <p
      title="Ce que l'agent a en mémoire dans ce fil. Plus il grossit, plus l'agent coûte et se perd : un nouveau fil repart de zéro."
      className="mt-1.5 px-1 text-right text-libelle text-texte-pale"
    >
      Contexte : {formaterJetons(contexte.jetons)}
      {part && ` · ${part} de la fenêtre`}
    </p>
  )
}
