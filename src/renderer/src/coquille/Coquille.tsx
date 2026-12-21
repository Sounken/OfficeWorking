import { useEffect, useRef, type ReactNode } from 'react'
import { Outlet, useLocation, useMatch } from 'react-router'
import { PlugZap } from 'lucide-react'
import { BarriereErreur } from '@renderer/components/BarriereErreur'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import { DemandesAccord } from '@renderer/accords/DemandesAccord'
import { creerMonde } from '@renderer/bureau/simulation'
import { VARIABLE_HAUTEUR_BANDEAUX } from '@renderer/lib/incrustation'
import { useMoteur } from '@renderer/moteur/contexte'
import { PanneauFil } from '@renderer/panneau/PanneauFil'
import { usePanneau } from '@renderer/panneau/etat-panneau'
import { cn } from '@renderer/lib/utils'
import { DialoguePremierLancement } from '@renderer/premier-lancement/DialoguePremierLancement'
import { usePremierLancement } from '@renderer/premier-lancement/usePremierLancement'
import { BandeauConsommation } from './BandeauConsommation'
import { BandeauMiseAJour } from './BandeauMiseAJour'
import { BoutonsFenetre } from './BoutonsFenetre'
import { ColonneGauche } from './ColonneGauche'
import { useColonneRepliee } from './etat-colonne'
import { Incrustation } from './Incrustation'
import { ModalesCoquille } from './ModalesCoquille'
import { ContexteMondeBureau } from './contexte-monde-bureau'

interface ProprietesCoquille {
  /** Panneau fixe à droite du contenu (missions…). Absent, le contenu prend la place. */
  panneauDroit?: ReactNode
}

const ID_CONTENU = 'contenu-principal'

/** Repli d'une zone qui flotte au-dessus des autres (modales, aperçu du bureau) : il flotte
 *  aussi, en bas à droite, au lieu de pousser la mise en page. */
const CLASSES_REPLI_FLOTTANT =
  'fixed right-4 bottom-4 z-50 max-w-sm rounded-lg border border-bordure bg-surface shadow-lg'

/** La fenêtre : colonne de navigation, contenu de la route ouverte, panneau de droite
 *  éventuel, incrustation du bureau, et les modales partagées. */
export function Coquille({ panneauDroit }: ProprietesCoquille): React.JSX.Element {
  const { chargement, erreurChargement, recharger, fils } = useMoteur()
  const { pathname } = useLocation()
  const memoireMonde = useRef(creerMonde())
  const bandeaux = useRef<HTMLDivElement>(null)
  const premierLancement = usePremierLancement(chargement === 'pret')
  const panneau = usePanneau()
  const repliee = useColonneRepliee()
  const filOuvertId = useMatch('/fil/:filId')?.params.filId
  const filOuvert = fils.find((fil) => fil.id === filOuvertId)
  // Sur un fil, le panneau de droite (Changes, Terminal, Bureau) remplace l'aperçu flottant.
  const panneauDuFil = chargement === 'pret' && filOuvert && panneau.ouvert
  const elargi = Boolean(panneauDuFil && panneau.elargi)

  // Les bandeaux du haut (accords, consommation, mise à jour) disent leur hauteur à l'aperçu du
  // bureau, qui flotte au-dessus : il se pose dessous au lieu de les masquer.
  useEffect(() => {
    const racine = document.documentElement
    const element = bandeaux.current
    if (!element) return
    const ecrire = (): void =>
      racine.style.setProperty(
        VARIABLE_HAUTEUR_BANDEAUX,
        `${element.getBoundingClientRect().height}px`
      )
    ecrire()
    const observateur = new ResizeObserver(ecrire)
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      racine.style.removeProperty(VARIABLE_HAUTEUR_BANDEAUX)
    }
  }, [chargement])

  // Chiffres proportionnels par défaut : avec Inter, les chiffres tabulaires du thème
  // élargissent aussi le trait d'union (« custom - agent »). Les heures, coûts et compteurs
  // repassent en tabulaires là où ils s'alignent.
  // `overflow-clip`, pas `overflow-hidden`, sur la fenêtre, le contenu et le panneau : un
  // conteneur masqué se fait encore défiler par le navigateur (élément amené à l'écran, curseur
  // suivi), et tout son contenu glisse alors hors de vue sans barre pour revenir. Seules les
  // listes qu'ils contiennent défilent.
  return (
    <ContexteMondeBureau value={memoireMonde}>
      <div className="flex h-screen overflow-clip bg-fond-page text-texte normal-nums">
        {/* La bande du haut remplace la barre de titre de Windows : on y tire la fenêtre. Rien
          de cliquable n'y passe, sauf le lien d'évitement, qui s'en exclut. Le contenu et le
          panneau de droite commencent dessous, hors des boutons de Windows. */}
        <div
          aria-hidden="true"
          className="fixed inset-x-0 top-0 h-(--hauteur-barre-titre) [app-region:drag]"
        />
        <button
          type="button"
          onClick={() => document.getElementById(ID_CONTENU)?.focus()}
          className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-libelle [app-region:no-drag] focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:outline-2 focus:outline-vert"
        >
          Aller au contenu
        </button>
        {repliee && chargement === 'pret' && <BoutonsFenetre className="fixed top-1 left-2 z-10" />}
        {/* Chaque zone arrête ses propres erreurs d'affichage : le reste reste utilisable. */}
        <BarriereErreur
          zone="La colonne de gauche"
          className="mt-(--hauteur-barre-titre) w-[288px] shrink-0"
        >
          <ColonneGauche />
        </BarriereErreur>
        <main
          id={ID_CONTENU}
          tabIndex={-1}
          hidden={elargi}
          className={cn(
            'mt-(--hauteur-barre-titre) mr-2 mb-2 flex min-w-0 flex-1 flex-col overflow-clip rounded-lg border border-bordure bg-surface outline-none',
            repliee && 'ml-2'
          )}
        >
          {chargement === 'pret' && (
            <div ref={bandeaux} data-bandeaux className="shrink-0">
              <BarriereErreur zone="Les demandes d'accord" compacte>
                <DemandesAccord />
              </BarriereErreur>
              <BarriereErreur zone="Le bandeau de consommation" compacte>
                <BandeauConsommation />
              </BarriereErreur>
              <BarriereErreur zone="Le bandeau de mise à jour" compacte>
                <BandeauMiseAJour />
              </BarriereErreur>
            </div>
          )}
          {/* Changer de page reprend une page tombée. */}
          {chargement === 'pret' && (
            <BarriereErreur zone="Cette page" cle={pathname} className="flex-1">
              <Outlet />
            </BarriereErreur>
          )}
          {chargement === 'erreur' && (
            <EtatVide
              className="flex-1"
              icone={PlugZap}
              titre="Le moteur de l'application ne répond pas."
              description={erreurChargement}
              action={
                <Button variant="outline" onClick={recharger}>
                  Réessayer
                </Button>
              }
            />
          )}
        </main>
        {panneauDuFil && filOuvert && (
          <aside
            aria-label="Panneau du fil"
            className={cn(
              'mt-(--hauteur-barre-titre) mr-2 mb-2 flex flex-col overflow-clip rounded-lg border border-bordure bg-surface',
              elargi ? 'min-w-0 flex-1' : 'w-[clamp(360px,36vw,640px)] shrink-0',
              elargi && repliee && 'ml-2'
            )}
          >
            <BarriereErreur zone="Le panneau du fil" className="flex min-h-0 flex-1 flex-col">
              <PanneauFil projetId={filOuvert.projetId} />
            </BarriereErreur>
          </aside>
        )}
        {panneauDroit && (
          <aside className="mt-(--hauteur-barre-titre) mr-2 mb-2 flex w-[320px] shrink-0 flex-col overflow-clip rounded-lg border border-bordure bg-surface">
            <BarriereErreur zone="Ce panneau">{panneauDroit}</BarriereErreur>
          </aside>
        )}
        {chargement === 'pret' && (
          <BarriereErreur zone="Une fenêtre de l'application" className={CLASSES_REPLI_FLOTTANT}>
            <ModalesCoquille />
          </BarriereErreur>
        )}
        {chargement === 'pret' && (
          <BarriereErreur zone="L'écran du premier lancement" className={CLASSES_REPLI_FLOTTANT}>
            <DialoguePremierLancement
              ouvert={premierLancement.ouvert}
              onReporter={premierLancement.reporter}
              onTermine={premierLancement.termine}
            />
          </BarriereErreur>
        )}
        {chargement === 'pret' && (
          <BarriereErreur zone="L'aperçu du bureau" className={CLASSES_REPLI_FLOTTANT}>
            <Incrustation idContenu={ID_CONTENU} masquee={Boolean(panneauDuFil)} />
          </BarriereErreur>
        )}
      </div>
    </ContexteMondeBureau>
  )
}
