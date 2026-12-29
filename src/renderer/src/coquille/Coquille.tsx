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
import { panneauOuvertSur, usePanneau } from '@renderer/panneau/etat-panneau'
import { cn } from '@renderer/lib/utils'
import { DialoguePremierLancement } from '@renderer/premier-lancement/DialoguePremierLancement'
import { usePremierLancement } from '@renderer/premier-lancement/usePremierLancement'
import { BandeauConsommation } from './BandeauConsommation'
import { BandeauMiseAJour } from './BandeauMiseAJour'
import { BarreDuHaut } from './BarreDuHaut'
import { BoutonsColonne } from './BoutonsColonne'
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
  'fixed right-4 bottom-4 z-50 max-w-sm rounded-lg border border-bordure bg-surface shadow-calque'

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
  // Sur un fil, le panneau de droite remplace l'aperçu flottant.
  const filDuPanneau = chargement === 'pret' ? filOuvert : undefined
  const panneauDuFil = Boolean(filDuPanneau) && panneauOuvertSur(panneau, filOuvertId)
  const elargi = panneauDuFil && panneau.elargi
  const placeDesBoutons = cn(
    repliee && 'pl-(--largeur-boutons-colonne)',
    !panneauDuFil && 'pr-(--largeur-boutons-fenetre)'
  )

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

  // Chiffres proportionnels par défaut : les chiffres tabulaires du thème élargissent aussi le
  // trait d'union (« custom - agent »). Les heures, coûts et compteurs
  // repassent en tabulaires là où ils s'alignent.
  // `overflow-clip`, pas `overflow-hidden`, sur la fenêtre, le contenu et le panneau : un
  // conteneur masqué se fait encore défiler par le navigateur (élément amené à l'écran, curseur
  // suivi), et tout son contenu glisse alors hors de vue sans barre pour revenir. Seules les
  // listes qu'ils contiennent défilent. `relative` : un texte pour lecteur d'écran (`sr-only`,
  // en position absolue) se mesure dans la fenêtre au lieu d'allonger le document, qui prenait
  // une deuxième barre de défilement.
  return (
    <ContexteMondeBureau value={memoireMonde}>
      <div className="relative flex h-screen overflow-clip bg-fond-page text-texte normal-nums">
        {/* Les cartes montent jusqu'en haut : leur barre, l'en-tête de la colonne et cette fine
          marge tiennent lieu de barre de titre, d'où l'on tire la fenêtre. */}
        <div aria-hidden="true" className="zone-tirable fixed inset-x-0 top-0 h-2" />
        <button
          type="button"
          onClick={() => document.getElementById(ID_CONTENU)?.focus()}
          className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-libelle [app-region:no-drag] focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:outline-2 focus:outline-vert"
        >
          Aller au contenu
        </button>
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
            'my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-clip rounded-xl border border-bordure bg-surface outline-none',
            repliee && 'ml-2'
          )}
        >
          <BarriereErreur
            zone="L'en-tête"
            cle={pathname}
            compacte
            className={cn('shrink-0', placeDesBoutons)}
          >
            <BarreDuHaut fil={filDuPanneau} className={placeDesBoutons} />
          </BarriereErreur>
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
        {/* Monté même fermé, pour garder en vie le terminal du projet ; un autre projet repart
            d'un panneau neuf. */}
        {filDuPanneau && (
          <aside
            key={filDuPanneau.projetId}
            aria-label="Panneau du fil"
            hidden={!panneauDuFil}
            className={cn(
              'my-2 mr-2 flex flex-col overflow-clip rounded-xl border border-bordure bg-surface',
              elargi ? 'min-w-0 flex-1' : 'w-[clamp(360px,36vw,640px)] shrink-0',
              elargi && repliee && 'ml-2'
            )}
          >
            <BarriereErreur zone="Le panneau du fil" className="flex min-h-0 flex-1 flex-col">
              <PanneauFil
                projetId={filDuPanneau.projetId}
                filId={filDuPanneau.id}
                visible={panneauDuFil}
                classeBarre={cn(
                  'pr-(--largeur-boutons-fenetre)',
                  elargi && repliee && 'pl-(--largeur-boutons-colonne)'
                )}
              />
            </BarriereErreur>
          </aside>
        )}
        {/* Après les cartes, pour rester au-dessus de leur barre et hors de ce qui se tire. */}
        {repliee && chargement === 'pret' && (
          <BoutonsColonne className="fixed top-2 left-4 z-10 h-12" />
        )}
        {panneauDroit && (
          <aside className="mt-(--hauteur-barre-titre) mr-2 mb-2 flex w-[320px] shrink-0 flex-col overflow-clip rounded-xl border border-bordure bg-surface">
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
