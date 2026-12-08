import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { CircleAlert, Search } from 'lucide-react'
import {
  RECHERCHE_TEXTE_MAX,
  RECHERCHE_TEXTE_MIN,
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
import { agentDuFil, agentParId } from '@renderer/moteur/selecteurs'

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

/** Cherche un mot dans les titres et les messages de tous les fils. Un résultat ouvre son fil,
 *  au message trouvé. */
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
        <DialogTitle className="sr-only">Rechercher dans les fils</DialogTitle>
        <DialogDescription className="sr-only">
          Casse et accents ignorés. Flèches pour choisir, Entrée pour ouvrir le fil.
        </DialogDescription>
        {/* Remonté à chaque ouverture : la recherche repart vide. */}
        {ouverte && <ContenuRecherche />}
      </DialogContent>
    </Dialog>
  )
}

function ContenuRecherche(): React.JSX.Element {
  const navigate = useNavigate()
  const [texte, setTexte] = useState('')
  const [lecture, setLecture] = useState<Lecture>({ etat: 'vide' })
  const [choisi, setChoisi] = useState(0)
  const derniere = useRef(0)
  const liste = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const cherche = texte.trim()
    const jeton = ++derniere.current
    if (cherche.length < RECHERCHE_TEXTE_MIN) return
    const minuterie = setTimeout(() => {
      setLecture({ etat: 'en_cours' })
      window.bureau.fils.rechercher(cherche).then(
        (recherche) => {
          if (derniere.current !== jeton) return
          setLecture({ etat: 'pret', recherche })
          setChoisi(0)
        },
        (erreur: unknown) => {
          if (derniere.current !== jeton) return
          setLecture({ etat: 'erreur', message: messageErreur(erreur) })
        }
      )
    }, DELAI_FRAPPE_MS)
    return () => clearTimeout(minuterie)
  }, [texte])

  // Un texte trop court n'interroge pas le moteur : la lecture précédente ne compte plus.
  const affichee: Lecture = texte.trim().length < RECHERCHE_TEXTE_MIN ? { etat: 'vide' } : lecture
  const resultats = affichee.etat === 'pret' ? affichee.recherche.resultats : []

  function ouvrir(resultat: ResultatRecherche): void {
    const cible = resultat.messageId ? `?message=${encodeURIComponent(resultat.messageId)}` : ''
    // La nouvelle adresse n'a plus `?modale=recherche` : la modale se ferme.
    void navigate(`/fil/${resultat.filId}${cible}`)
  }

  function surTouche(evenement: KeyboardEvent<HTMLInputElement>): void {
    if (resultats.length === 0) return
    const deplacement = { ArrowDown: 1, ArrowUp: -1 }[evenement.key]
    if (deplacement) {
      evenement.preventDefault()
      const suivant = (choisi + deplacement + resultats.length) % resultats.length
      setChoisi(suivant)
      liste.current?.children[suivant]?.scrollIntoView({ block: 'nearest' })
    } else if (evenement.key === 'Enter') {
      evenement.preventDefault()
      ouvrir(resultats[choisi])
    }
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b border-bordure-ligne px-4">
        <Search aria-hidden="true" className="size-4 shrink-0 text-texte-pale" strokeWidth={1.75} />
        <input
          autoFocus
          type="search"
          value={texte}
          maxLength={RECHERCHE_TEXTE_MAX}
          onChange={(evenement) => setTexte(evenement.target.value)}
          onKeyDown={surTouche}
          placeholder="Chercher dans les fils…"
          aria-label="Texte cherché"
          aria-controls="resultats-recherche"
          aria-activedescendant={resultats.length > 0 ? `resultat-${choisi}` : undefined}
          className="h-12 min-w-0 flex-1 bg-transparent text-texte outline-none placeholder:text-texte-pale [&::-webkit-search-cancel-button]:hidden"
        />
        <kbd className="shrink-0 rounded border border-bordure px-1.5 py-0.5 font-sans text-[11px] text-texte-pale">
          Échap
        </kbd>
      </div>
      <div className="max-h-[min(460px,60vh)] min-h-0 overflow-y-auto">
        <EtatRecherche lecture={affichee} />
        {resultats.length > 0 && (
          <ul
            ref={liste}
            id="resultats-recherche"
            role="listbox"
            aria-label="Résultats"
            className="py-1.5"
          >
            {resultats.map((resultat, rang) => (
              <LigneResultat
                key={`${resultat.filId}-${resultat.messageId ?? 'titre'}`}
                id={`resultat-${rang}`}
                resultat={resultat}
                choisi={rang === choisi}
                onSurvol={() => setChoisi(rang)}
                onOuvrir={() => ouvrir(resultat)}
              />
            ))}
          </ul>
        )}
        {affichee.etat === 'pret' && affichee.recherche.incomplete && (
          <p className="border-t border-bordure-ligne px-4 py-2.5 text-petite text-texte-pale">
            Recherche arrêtée avant d&apos;avoir tout lu ({resultats.length} résultats) : précisez
            le texte pour trouver les autres.
          </p>
        )}
      </div>
    </>
  )
}

function EtatRecherche({ lecture }: { lecture: Lecture }): React.JSX.Element | null {
  const texte = 'px-4 py-6 text-center text-libelle text-texte-doux'
  switch (lecture.etat) {
    case 'vide':
      return (
        <p className={texte}>
          Un mot ou une expression, dans les titres et les messages de tous les fils.
        </p>
      )
    case 'en_cours':
      return null
    case 'erreur':
      return (
        <p
          role="alert"
          className={cn(texte, 'flex items-center justify-center gap-2 text-danger-texte')}
        >
          <CircleAlert aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {lecture.message}
        </p>
      )
    case 'pret':
      return lecture.recherche.resultats.length === 0 ? (
        <p role="status" className={texte}>
          Aucun fil ne contient ce texte.
        </p>
      ) : null
  }
}

function LigneResultat({
  id,
  resultat,
  choisi,
  onSurvol,
  onOuvrir
}: {
  id: string
  resultat: ResultatRecherche
  choisi: boolean
  onSurvol(): void
  onOuvrir(): void
}): React.JSX.Element {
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
    <li
      id={id}
      role="option"
      aria-selected={choisi}
      onMouseMove={onSurvol}
      onClick={onOuvrir}
      className={cn(
        'mx-1.5 flex cursor-pointer gap-3 rounded-md px-2.5 py-2',
        choisi && 'bg-fond-survol'
      )}
    >
      {agent ? (
        <AvatarAgent agent={agent} taille={26} className="mt-0.5" />
      ) : (
        <span className="size-[26px] shrink-0" />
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
    </li>
  )
}

/** L'extrait, avec chaque passage trouvé surligné. */
function Extrait({ resultat }: { resultat: ResultatRecherche }): React.JSX.Element {
  const morceaux: React.ReactNode[] = []
  let position = 0
  for (const { debut, fin } of resultat.surlignages) {
    if (debut > position) morceaux.push(resultat.extrait.slice(position, debut))
    morceaux.push(
      <mark key={debut} className="rounded-[3px] bg-attention-fond px-0.5 text-attention-texte">
        {resultat.extrait.slice(debut, fin)}
      </mark>
    )
    position = fin
  }
  morceaux.push(resultat.extrait.slice(position))
  return <>{morceaux}</>
}
