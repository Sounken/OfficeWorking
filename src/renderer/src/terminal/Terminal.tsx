import { useEffect, useRef, useState } from 'react'
import { Terminal as XTerm, type ITheme } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { TERMINAL_ECRITURE_MAX, type Evenement, type TerminalRejoint } from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { preparerCollage } from './collage'

// Un terminal de l'utilisateur : PowerShell dans le projet ou l'une de ses copies de travail, ou un
// terminal que le moteur a déjà ouvert. Autonome : il ouvre son terminal au montage, le ferme au démontage, suit la taille de son
// conteneur et le thème clair ou sombre. Le moteur choisit l'exécutable et valide le dossier.

interface ProprietesTerminal {
  /** Absent quand on rejoint un terminal ouvert sur un serveur. */
  projetId?: string
  /** Chemin d'une copie de travail Git du projet ; absent, le terminal s'ouvre dans le projet. */
  copieDeTravail?: string
  /** Un terminal déjà ouvert par le moteur (bouton « Run », serveur), à montrer : il n'est
   *  ni ouvert ni fermé ici. */
  terminalARejoindre?: string
  /** Le terminal est une session sur un serveur : elle se reconnecte par cet appel, et le
   *  presse-papiers y suit les habitudes de Windows. */
  surReconnexion?: () => void
  className?: string
}

type EvenementTerminal = Extract<Evenement, { type: 'terminal_sortie' | 'terminal_termine' }>

/** Ce qui s'affiche sous le terminal : rien tant qu'il tourne. */
type Situation =
  | { type: 'ouverture' }
  | { type: 'ouvert' }
  | { type: 'termine'; code: number }
  | { type: 'erreur'; message: string }

const DEFILEMENT_LIGNES = 5000

function jeton(styles: CSSStyleDeclaration, nom: string): string {
  return styles.getPropertyValue(nom).trim()
}

/** Les couleurs du terminal, lues dans les jetons du thème en vigueur (jetons.css). */
function themeDepuisJetons(): ITheme {
  const styles = getComputedStyle(document.documentElement)
  const ansi = (nom: string): string => jeton(styles, `--terminal-${nom}`)
  return {
    background: jeton(styles, '--surface'),
    foreground: jeton(styles, '--texte'),
    cursor: jeton(styles, '--texte'),
    cursorAccent: jeton(styles, '--surface'),
    selectionBackground: jeton(styles, '--bordure-forte'),
    selectionForeground: jeton(styles, '--texte'),
    black: ansi('noir'),
    red: ansi('rouge'),
    green: ansi('vert'),
    yellow: ansi('jaune'),
    blue: ansi('bleu'),
    magenta: ansi('magenta'),
    cyan: ansi('cyan'),
    white: ansi('blanc'),
    brightBlack: ansi('noir-vif'),
    brightRed: ansi('rouge-vif'),
    brightGreen: ansi('vert-vif'),
    brightYellow: ansi('jaune-vif'),
    brightBlue: ansi('bleu-vif'),
    brightMagenta: ansi('magenta-vif'),
    brightCyan: ansi('cyan-vif'),
    brightWhite: ansi('blanc-vif')
  }
}

function policeDepuisJetons(): { fontFamily: string; fontSize: number } {
  const styles = getComputedStyle(document.documentElement)
  const taille = Number.parseFloat(jeton(styles, '--taille-code'))
  return {
    fontFamily: jeton(styles, '--police-code') || 'Consolas, monospace',
    fontSize: Number.isFinite(taille) ? taille : 13
  }
}

/** Un long collage part en morceaux : le moteur refuse un texte plus long d'un coup. */
function morceaux(texte: string): string[] {
  const resultat: string[] = []
  for (let debut = 0; debut < texte.length; debut += TERMINAL_ECRITURE_MAX) {
    resultat.push(texte.slice(debut, debut + TERMINAL_ECRITURE_MAX))
  }
  return resultat
}

/** Ctrl+C copie quand du texte est choisi, Ctrl+V colle, le clic droit fait l'un ou l'autre. Un shell
 *  distant recevrait sinon ces touches telles quelles ; PowerShell, lui, sait déjà coller. */
function suivrePressePapiers(
  xterm: XTerm,
  element: HTMLElement,
  coller: (texte: string) => void
): () => void {
  function copier(): void {
    void navigator.clipboard.writeText(xterm.getSelection())
    // Sans sélection, le Ctrl+C suivant interrompt de nouveau la commande.
    xterm.clearSelection()
  }
  xterm.attachCustomKeyEventHandler((touche) => {
    if (touche.type !== 'keydown' || !touche.ctrlKey || touche.altKey) return true
    const lettre = touche.key.toLowerCase()
    // Laissée au navigateur, qui déclenche l'événement `paste`.
    if (lettre === 'v') return false
    if (lettre !== 'c' || !xterm.hasSelection()) return true
    touche.preventDefault()
    copier()
    return false
  })
  const clicDroit = (evenement: MouseEvent): void => {
    evenement.preventDefault()
    if (xterm.hasSelection()) copier()
    else void navigator.clipboard.readText().then(coller)
  }
  // En capture : xterm collerait sinon le texte tel quel.
  const collage = (evenement: ClipboardEvent): void => {
    evenement.preventDefault()
    evenement.stopPropagation()
    coller(evenement.clipboardData?.getData('text/plain') ?? '')
  }
  element.addEventListener('contextmenu', clicDroit)
  element.addEventListener('paste', collage, { capture: true })
  return () => {
    element.removeEventListener('contextmenu', clicDroit)
    element.removeEventListener('paste', collage, { capture: true })
  }
}

export function Terminal({
  projetId,
  copieDeTravail,
  terminalARejoindre,
  surReconnexion,
  className
}: ProprietesTerminal): React.JSX.Element {
  const conteneur = useRef<HTMLDivElement>(null)
  const [situation, setSituation] = useState<Situation>({ type: 'ouverture' })
  /** Change pour rouvrir un terminal fermé. */
  const [essai, setEssai] = useState(0)
  const distant = surReconnexion !== undefined
  /** Un collage de plusieurs lignes, que l'utilisateur lit avant qu'il parte. */
  const [aColler, setAColler] = useState<{ texte: string; coller(): void } | null>(null)

  useEffect(() => {
    const element = conteneur.current
    if (!element) return
    let actif = true
    let terminalId: string | null = null
    // La sortie peut arriver avant la réponse à `ouvrir` : elle attend ici d'être reconnue.
    let reconnu = false
    // xterm répond aux questions que contient la sortie rejouée : ces réponses ont déjà été données.
    let rejeu = false
    const enAttente: EvenementTerminal[] = []

    const xterm = new XTerm({
      ...policeDepuisJetons(),
      theme: themeDepuisJetons(),
      cursorBlink: true,
      scrollback: DEFILEMENT_LIGNES
    })
    const ajustement = new FitAddon()
    xterm.loadAddon(ajustement)
    xterm.open(element)
    const oublierPressePapiers = distant
      ? suivrePressePapiers(xterm, element, (brut) => {
          const { texte, aConfirmer } = preparerCollage(brut)
          const coller = (): void => xterm.paste(texte)
          if (aConfirmer) setAColler({ texte, coller })
          else if (texte !== '') coller()
        })
      : undefined

    /** Ajuste la grille au conteneur ; rien tant qu'il est caché (onglet inactif). */
    const ajuster = (): void => {
      if (element.clientWidth > 0 && element.clientHeight > 0) ajustement.fit()
    }
    ajuster()

    const traiter = (evenement: EvenementTerminal): void => {
      if (evenement.terminalId !== terminalId) return
      if (evenement.type === 'terminal_sortie') {
        xterm.write(evenement.donnees)
      } else {
        terminalId = null
        setSituation({ type: 'termine', code: evenement.code })
      }
    }
    const desabonner = window.bureau.surEvenement((evenement) => {
      if (evenement.type !== 'terminal_sortie' && evenement.type !== 'terminal_termine') return
      if (!reconnu) enAttente.push(evenement)
      else traiter(evenement)
    })

    /** Rejoint, le terminal rend ce qu'il a déjà affiché : ce qui est arrivé avant la réponse y
     *  est compris. */
    async function rejoindre(id: string): Promise<TerminalRejoint> {
      const rejoint = await window.bureau.terminal.rejoindre(id)
      if (!rejoint) throw new Error('Ce terminal est fermé.')
      enAttente.splice(0)
      if (actif) {
        rejeu = true
        xterm.write(rejoint.sortie, () => {
          rejeu = false
        })
        void window.bureau.terminal.redimensionner(id, xterm.cols, xterm.rows)
      }
      return rejoint
    }

    const ouverture: Promise<{ id: string; code?: number | null }> = terminalARejoindre
      ? rejoindre(terminalARejoindre)
      : window.bureau.terminal.ouvrir(projetId ?? '', {
          copieDeTravail,
          colonnes: xterm.cols,
          lignes: xterm.rows
        })
    ouverture.then(
      (ouvert) => {
        reconnu = true
        if (!actif) {
          if (!terminalARejoindre) void window.bureau.terminal.fermer(ouvert.id)
          return
        }
        if (typeof ouvert.code === 'number') {
          setSituation({ type: 'termine', code: ouvert.code })
          return
        }
        terminalId = ouvert.id
        for (const evenement of enAttente.splice(0)) traiter(evenement)
        if (terminalId !== null) setSituation({ type: 'ouvert' })
        xterm.focus()
      },
      (erreur: unknown) => {
        reconnu = true
        if (actif) setSituation({ type: 'erreur', message: messageErreur(erreur) })
      }
    )

    const saisie = xterm.onData((donnees) => {
      if (terminalId === null || rejeu) return
      for (const morceau of morceaux(donnees)) {
        window.bureau.terminal.ecrire(terminalId, morceau).catch((erreur: unknown) => {
          console.error('Écriture dans le terminal impossible', erreur)
        })
      }
    })
    const taille = xterm.onResize(({ cols, rows }) => {
      if (terminalId !== null) void window.bureau.terminal.redimensionner(terminalId, cols, rows)
    })

    let image = 0
    const observateur = new ResizeObserver(() => {
      cancelAnimationFrame(image)
      image = requestAnimationFrame(ajuster)
    })
    observateur.observe(element)

    // Le thème suit Windows ou le réglage « Apparence » : le moteur change la préférence de
    // couleur de la fenêtre, et les jetons avec elle.
    const sombre = window.matchMedia('(prefers-color-scheme: dark)')
    const changerTheme = (): void => {
      xterm.options.theme = themeDepuisJetons()
    }
    sombre.addEventListener('change', changerTheme)

    return () => {
      actif = false
      desabonner()
      oublierPressePapiers?.()
      saisie.dispose()
      taille.dispose()
      observateur.disconnect()
      cancelAnimationFrame(image)
      sombre.removeEventListener('change', changerTheme)
      if (terminalId !== null && !terminalARejoindre) {
        void window.bureau.terminal.fermer(terminalId)
      }
      xterm.dispose()
    }
  }, [projetId, copieDeTravail, terminalARejoindre, distant, essai])

  return (
    <div className={cn('flex min-h-0 flex-col bg-surface', className)}>
      {/* Le cadre intérieur laisse une marge autour de la grille : la mesure de l'ajustement
          se fait sur le conteneur sans marge. */}
      <div className="min-h-0 flex-1 px-2 pt-2">
        <div ref={conteneur} className="size-full" />
      </div>
      {(situation.type === 'termine' || situation.type === 'erreur') && (
        <div
          role="status"
          className={cn(
            'flex items-center justify-between gap-3 border-t border-bordure px-3 py-2 text-petite',
            situation.type === 'erreur' ? 'text-danger-texte' : 'text-texte-doux'
          )}
        >
          <span>
            {situation.type === 'erreur'
              ? situation.message
              : distant
                ? 'Session terminée.'
                : `Terminal fermé (code ${situation.code}).`}
          </span>
          {surReconnexion && (
            <Button variant="outline" size="xs" onClick={surReconnexion}>
              Se reconnecter
            </Button>
          )}
          {!terminalARejoindre && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                setSituation({ type: 'ouverture' })
                setEssai((n) => n + 1)
              }}
            >
              Rouvrir
            </Button>
          )}
        </div>
      )}
      <Confirmation
        ouverte={aColler !== null}
        onOuvertureChange={(ouverte) => {
          if (!ouverte) setAColler(null)
        }}
        titre="Coller plusieurs lignes ?"
        description={
          <>
            Chaque ligne peut partir aussitôt comme une commande. Lisez ce que contient le
            presse-papiers :
            <span className="mt-3 block max-h-60 overflow-auto rounded-md bg-fond-page p-3 font-mono text-code whitespace-pre-wrap break-all text-texte select-text">
              {aColler?.texte}
            </span>
          </>
        }
        libelleAction="Coller"
        onConfirmer={async () => aColler?.coller()}
      />
    </div>
  )
}
