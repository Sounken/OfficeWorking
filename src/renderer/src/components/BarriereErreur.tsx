import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@renderer/components/ui/button'
import { CONSEIL_MOTEUR_EN_RETARD, moteurEnRetard } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { MessageErreur } from './MessageErreur'

interface ProprietesBarriereErreur {
  children: ReactNode
  /** Ce qui manque à l'écran quand la zone tombe, en début de phrase : « Cette page »,
   *  « La colonne de gauche »… */
  zone: string
  /** Quand cette valeur change (la page ouverte, par exemple), la zone réessaie d'elle-même. */
  cle?: unknown
  /** Une ligne dans une liste : message court, sans bouton pour recharger la fenêtre. */
  compacte?: boolean
  /** Élément du repli : `li` dans une liste. */
  element?: 'div' | 'li'
  /** Classes du repli, pour le placer comme la zone qu'il remplace. */
  className?: string
}

interface EtatBarriereErreur {
  erreur: Error | null
  cle: unknown
}

/** Arrête une erreur d'affichage à la zone où elle s'est produite : le reste de l'application
 *  reste utilisable, et la zone se reprend par « Réessayer », en changeant de page ou en
 *  rechargeant la fenêtre. React n'offre cette reprise qu'aux composants de classe. */
export class BarriereErreur extends Component<ProprietesBarriereErreur, EtatBarriereErreur> {
  constructor(proprietes: ProprietesBarriereErreur) {
    super(proprietes)
    this.state = { erreur: null, cle: proprietes.cle }
  }

  static getDerivedStateFromError(erreur: unknown): Partial<EtatBarriereErreur> {
    return { erreur: erreur instanceof Error ? erreur : new Error(String(erreur)) }
  }

  static getDerivedStateFromProps(
    proprietes: ProprietesBarriereErreur,
    etat: EtatBarriereErreur
  ): Partial<EtatBarriereErreur> | null {
    return Object.is(proprietes.cle, etat.cle) ? null : { cle: proprietes.cle, erreur: null }
  }

  componentDidCatch(erreur: Error, info: ErrorInfo): void {
    console.error(`Affichage : « ${this.props.zone} » est tombée.`, erreur, info.componentStack)
  }

  render(): ReactNode {
    const { erreur } = this.state
    if (!erreur) return this.props.children
    const { zone, compacte, element: Element = 'div', className } = this.props
    const reessayer = (): void => this.setState({ erreur: null })

    if (compacte) {
      return (
        <Element className={cn('px-2 py-1', className)}>
          <MessageErreur onReessayer={reessayer}>
            {zone} n&apos;a pas pu s&apos;afficher.
          </MessageErreur>
        </Element>
      )
    }
    // Recharger la fenêtre ne met pas le moteur à jour : seul le conseil de relancer sert.
    if (moteurEnRetard(erreur)) {
      return (
        <Element className={cn('p-4', className)}>
          <MessageErreur>
            {zone} n&apos;a pas pu s&apos;afficher. {CONSEIL_MOTEUR_EN_RETARD}
          </MessageErreur>
        </Element>
      )
    }
    return (
      <Element className={cn('flex flex-col items-start gap-2 p-4', className)}>
        <MessageErreur onReessayer={reessayer}>
          {zone} n&apos;a pas pu s&apos;afficher : {erreur.message}. Le reste de l&apos;application
          fonctionne.
        </MessageErreur>
        <Button size="xs" variant="ghost" onClick={() => window.location.reload()}>
          Recharger la fenêtre
        </Button>
      </Element>
    )
  }
}
