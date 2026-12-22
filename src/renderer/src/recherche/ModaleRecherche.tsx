import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { CircleAlert, Search } from 'lucide-react'
import {
  RECHERCHE_TEXTE_MAX,
  RECHERCHE_TEXTE_MIN,
  type Fil,
  type RechercheFils,
  type ResultatRecherche
} from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { dateComplete, dateRelative, useMaintenant } from '@renderer/lib/dates'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentDuFil, agentParId, filsRecents } from '@renderer/moteur/selecteurs'
import { correspond, filtrerCommandes, type Commande } from './commandes'
import { useCommandes } from './useCommandes'

/** Fils proposés avant toute frappe, puis d'après leur titre : la recherche complète suit. */
const FILS_RECENTS_MONTRES = 5
const FILS_PAR_TITRE_MONTRES = 6

/** Attente après la dernière frappe avant d'interroger le moteur. */
const DELAI_FRAPPE_MS = 200

type Lecture =
  | { etat: 'vide' }
  | { etat: 'en_cours' }
  | { etat: 'pret'; recherche: RechercheFils }
  | { etat: 'erreur'; message: string }

interface ProprietesModaleRecherche {
  ouverte: boolean
  onFermer(): void
}

/** La palette (Ctrl+K), comme celle de Raycast : lancer une commande, ouvrir un fil par son titre,
 *  ou chercher un mot dans les messages de tous les fils. Un résultat ouvre son fil, au message
 *  trouvé. */
export function ModaleRecherche({
  ouverte,
  onFermer
}: ProprietesModaleRecherche): React.JSX.Element {
  return (
    <Dialog open={ouverte} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] flex translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-[640px]"
      >
        <DialogTitle className="sr-only">Commandes et recherche</DialogTitle>
        <DialogDescription className="sr-only">
          Casse et accents ignorés. Flèches pour choisir, Entrée pour lancer la commande ou ouvrir
          le fil.
        </DialogDescription>
        {/* Remonté à chaque ouverture : la recherche repart vide. */}
        {ouverte && <ContenuRecherche />}
      </DialogContent>
    </Dialog>
  )
}

/** Une ligne de la palette, quelle que soit sa section. */
type Entree =
  | { type: 'commande'; cle: string; commande: Commande }
  | { type: 'fil'; cle: string; fil: Fil }
  | { type: 'message'; cle: string; resultat: ResultatRecherche }

interface Section {
  titre: string
  entrees: Entree[]
}

function ContenuRecherche(): React.JSX.Element {
  const navigate = useNavigate()
  const { fils } = useMoteur()
  const commandes = useCommandes()
  const [texte, setTexte] = useState('')
  const [lecture, setLecture] = useState<Lecture>({ etat: 'vide' })
  const [choisi, setChoisi] = useState(0)
  const derniere = useRef(0)
  const liste = useRef<HTMLDivElement>(null)
  const cherche = texte.trim()

  useEffect(() => {
    const jeton = ++derniere.current
    if (cherche.length < RECHERCHE_TEXTE_MIN) return
    const minuterie = setTimeout(() => {
      setLecture({ etat: 'en_cours' })
      window.bureau.fils.rechercher(cherche).then(
        (recherche) => {
          if (derniere.current === jeton) setLecture({ etat: 'pret', recherche })
        },
        (erreur: unknown) => {
          if (derniere.current !== jeton) return
          setLecture({ etat: 'erreur', message: messageErreur(erreur) })
        }
      )
    }, DELAI_FRAPPE_MS)
    return () => clearTimeout(minuterie)
  }, [cherche])

  // Un texte trop court n'interroge pas le moteur : la lecture précédente ne compte plus.
  const affichee: Lecture = cherche.length < RECHERCHE_TEXTE_MIN ? { etat: 'vide' } : lecture
  const recents = filsRecents(fils)
  const filsTrouves = cherche
    ? recents.filter((fil) => correspond(cherche, fil.titre)).slice(0, FILS_PAR_TITRE_MONTRES)
    : recents.slice(0, FILS_RECENTS_MONTRES)
  const messages =
    affichee.etat === 'pret'
      ? affichee.recherche.resultats.filter(
          // Un titre déjà listé au-dessus ne se répète pas.
          (resultat) =>
            resultat.messageId !== null || !filsTrouves.some((fil) => fil.id === resultat.filId)
        )
      : []

  const sections: Section[] = [
    {
      titre: cherche ? 'Fils' : 'Fils récents',
      entrees: filsTrouves.map((fil) => ({ type: 'fil' as const, cle: `fil-${fil.id}`, fil }))
    },
    {
      titre: 'Commandes',
      entrees: filtrerCommandes(commandes, cherche).map((commande) => ({
        type: 'commande' as const,
        cle: `commande-${commande.id}`,
        commande
      }))
    },
    {
      titre: 'Dans les messages',
      entrees: messages.map((resultat) => ({
        type: 'message' as const,
        cle: `message-${resultat.filId}-${resultat.messageId ?? 'titre'}`,
        resultat
      }))
    }
  ].filter((section) => section.entrees.length > 0)
  const entrees = sections.flatMap((section) => section.entrees)
  // Les résultats arrivent pendant qu'on choisit : la ligne choisie reste dans la liste.
  const courant = Math.min(choisi, entrees.length - 1)

  function ouvrir(entree: Entree): void {
    switch (entree.type) {
      case 'commande':
        return entree.commande.lancer()
      // La nouvelle adresse n'a plus `?modale=recherche` : la modale se ferme.
      case 'fil':
        return void navigate(`/fil/${entree.fil.id}`)
      case 'message': {
        const { filId, messageId } = entree.resultat
        const cible = messageId ? `?message=${encodeURIComponent(messageId)}` : ''
        return void navigate(`/fil/${filId}${cible}`)
      }
    }
  }

  function surTouche(evenement: KeyboardEvent<HTMLInputElement>): void {
    if (entrees.length === 0) return
    const deplacement = { ArrowDown: 1, ArrowUp: -1 }[evenement.key]
    if (deplacement) {
      evenement.preventDefault()
      const suivant = (courant + deplacement + entrees.length) % entrees.length
      setChoisi(suivant)
      liste.current
        ?.querySelector(`#entree-${suivant}`)
        ?.scrollIntoView({ block: suivant === 0 ? 'end' : 'nearest' })
    } else if (evenement.key === 'Enter') {
      evenement.preventDefault()
      ouvrir(entrees[courant])
    }
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b border-bordure-ligne px-4">
        <Search aria-hidden="true" className="size-4 shrink-0 text-texte-pale" strokeWidth={1.75} />
        <input
          autoFocus
          type="search"
          role="combobox"
          aria-expanded="true"
          value={texte}
          maxLength={RECHERCHE_TEXTE_MAX}
          onChange={(evenement) => {
            setTexte(evenement.target.value)
            setChoisi(0)
          }}
          onKeyDown={surTouche}
          placeholder="Lancer une commande, ouvrir un fil, chercher un mot…"
          aria-label="Commande ou texte cherché"
          aria-controls="resultats-recherche"
          aria-activedescendant={entrees.length > 0 ? `entree-${courant}` : undefined}
          className="h-12 min-w-0 flex-1 bg-transparent text-texte outline-none placeholder:text-texte-pale [&::-webkit-search-cancel-button]:hidden"
        />
        <Touche>Échap</Touche>
      </div>
      <div ref={liste} className="max-h-[min(460px,60vh)] min-h-0 overflow-y-auto">
        <div id="resultats-recherche" role="listbox" aria-label="Résultats" className="py-1.5">
          {sections.map((section) => (
            <div key={section.titre} role="group" aria-label={section.titre} className="pb-1">
              <p
                aria-hidden="true"
                className="px-4 pt-1.5 pb-1 text-petite font-medium text-texte-pale"
              >
                {section.titre}
              </p>
              {section.entrees.map((entree) => {
                const rang = entrees.indexOf(entree)
                return (
                  <LigneEntree
                    key={entree.cle}
                    id={`entree-${rang}`}
                    choisi={rang === courant}
                    onSurvol={() => setChoisi(rang)}
                    onOuvrir={() => ouvrir(entree)}
                  >
                    <ContenuEntree entree={entree} />
                  </LigneEntree>
                )
              })}
            </div>
          ))}
        </div>
        <EtatRecherche lecture={affichee} aucuneEntree={entrees.length === 0} />
        {affichee.etat === 'pret' && affichee.recherche.incomplete && (
          <p className="border-t border-bordure-ligne px-4 py-2.5 text-petite text-texte-pale">
            Recherche arrêtée avant d&apos;avoir tout lu : précisez le texte pour trouver les autres
            messages.
          </p>
        )}
      </div>
    </>
  )
}

function Touche({ children }: { children: string }): React.JSX.Element {
  return (
    <kbd className="shrink-0 rounded border border-bordure px-1.5 py-0.5 font-sans text-[11px] text-texte-pale">
      {children}
    </kbd>
  )
}

function LigneEntree({
  id,
  choisi,
  onSurvol,
  onOuvrir,
  children
}: {
  id: string
  choisi: boolean
  onSurvol(): void
  onOuvrir(): void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div
      id={id}
      role="option"
      aria-selected={choisi}
      onMouseMove={onSurvol}
      onClick={onOuvrir}
      className={cn(
        'mx-1.5 flex min-h-9 cursor-pointer items-center gap-3 rounded-md px-2.5 py-1.5',
        choisi && 'bg-fond-survol'
      )}
    >
      {children}
    </div>
  )
}

function ContenuEntree({ entree }: { entree: Entree }): React.JSX.Element {
  switch (entree.type) {
    case 'commande': {
      const { icone: Icone, libelle, raccourci } = entree.commande
      return (
        <>
          <span className="flex w-5 shrink-0 justify-center">
            <Icone aria-hidden="true" className="size-4 text-texte-doux" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1 truncate text-libelle text-texte">{libelle}</span>
          {raccourci && <Touche>{raccourci}</Touche>}
        </>
      )
    }
    case 'fil':
      return <ContenuFil fil={entree.fil} />
    case 'message':
      return <ContenuMessage resultat={entree.resultat} />
  }
}

function ContenuFil({ fil }: { fil: Fil }): React.JSX.Element {
  const { equipe, projets } = useMoteur()
  const maintenant = useMaintenant()
  const agent = agentDuFil(equipe, fil)
  const projet = projets.find((candidat) => candidat.id === fil.projetId)
  return (
    <>
      <span className="flex w-5 shrink-0 justify-center">
        {agent && <AvatarAgent agent={agent} taille={20} />}
      </span>
      <span className="min-w-0 truncate text-libelle text-texte">{fil.titre}</span>
      {projet && (
        <span className="max-w-[160px] shrink-0 truncate text-petite text-texte-pale">
          {projet.nom}
        </span>
      )}
      <time
        dateTime={fil.modifieLe}
        title={dateComplete(fil.modifieLe)}
        className="ml-auto shrink-0 text-petite text-texte-pale"
      >
        {dateRelative(fil.modifieLe, maintenant)}
      </time>
    </>
  )
}

/** Ce que la recherche dans les messages ne dit pas par ses résultats. */
function EtatRecherche({
  lecture,
  aucuneEntree
}: {
  lecture: Lecture
  aucuneEntree: boolean
}): React.JSX.Element | null {
  const texte = 'px-4 pt-2 pb-5 text-center text-libelle text-texte-doux'
  if (lecture.etat === 'erreur') {
    return (
      <p
        role="alert"
        className={cn(texte, 'flex items-center justify-center gap-2 text-danger-texte')}
      >
        <CircleAlert aria-hidden="true" className="size-4" strokeWidth={1.75} />
        {lecture.message}
      </p>
    )
  }
  // Pendant la lecture, rien : une réponse arrive en un instant.
  if (!aucuneEntree || lecture.etat === 'en_cours') return null
  return (
    <p role="status" className={texte}>
      Aucune commande ni aucun fil ne correspond.
    </p>
  )
}

function ContenuMessage({ resultat }: { resultat: ResultatRecherche }): React.JSX.Element {
  const { fils, equipe, projets } = useMoteur()
  const maintenant = useMaintenant()
  const fil = fils.find((candidat) => candidat.id === resultat.filId)
  const agentDuMessage =
    resultat.auteur?.type === 'agent' ? agentParId(equipe, resultat.auteur.agentId) : undefined
  const agent = agentDuMessage ?? (fil && agentDuFil(equipe, fil))
  const projet = fil && projets.find((candidat) => candidat.id === fil.projetId)
  const auteur =
    resultat.auteur === null
      ? 'Titre du fil'
      : resultat.auteur.type === 'utilisateur'
        ? 'Vous'
        : resultat.auteur.type === 'application'
          ? 'Application'
          : (agentDuMessage?.nom ?? 'Agent retiré')

  return (
    <>
      {agent ? (
        <AvatarAgent agent={agent} taille={20} className="self-start" />
      ) : (
        <span className="size-5 shrink-0" />
      )}
      <span className="min-w-0 flex-1 leading-tight">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 truncate font-medium text-texte">{fil?.titre ?? 'Fil'}</span>
          <span className="shrink-0 text-petite text-texte-pale">
            {auteur}
            {projet && ` · ${projet.nom}`}
          </span>
          <time
            dateTime={resultat.date}
            title={dateComplete(resultat.date)}
            className="ml-auto shrink-0 text-petite text-texte-pale"
          >
            {dateRelative(resultat.date, maintenant)}
          </time>
        </span>
        <span className="mt-1 line-clamp-2 text-libelle text-texte-doux">
          <Extrait resultat={resultat} />
        </span>
      </span>
    </>
  )
}

/** L'extrait, avec chaque passage trouvé surligné. */
function Extrait({ resultat }: { resultat: ResultatRecherche }): React.JSX.Element {
  const morceaux: React.ReactNode[] = []
  let position = 0
  for (const { debut, fin } of resultat.surlignages) {
    if (debut > position) morceaux.push(resultat.extrait.slice(position, debut))
    morceaux.push(
      <mark key={debut} className="rounded-[2px] bg-attention-fond text-attention-texte">
        {resultat.extrait.slice(debut, fin)}
      </mark>
    )
    position = fin
  }
  morceaux.push(resultat.extrait.slice(position))
  return <>{morceaux}</>
}
