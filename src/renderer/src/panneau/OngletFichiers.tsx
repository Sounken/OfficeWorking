import { useEffect, useRef, useState } from 'react'
import {
  ChevronRight,
  ChevronsDownUp,
  Database,
  File as FileSimple,
  FileCode2,
  FileCog,
  FileImage,
  FileText,
  Folder,
  FolderOpen,
  RefreshCw,
  Search,
  type LucideIcon
} from 'lucide-react'
import type { EntreeDossier } from '@shared/contrat'
import { EtatVide } from '@renderer/components/EtatVide'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'
import { ApercuFichier } from './ApercuFichier'
import { nomEtDossier } from './nom-de-fichier'
import { useArborescence, useRechercheFichiers, type Arborescence } from './useArborescence'

const LIGNE =
  'flex h-7 w-full min-w-0 items-center gap-2 rounded-md pr-2 text-left text-petite text-texte transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-vert aria-[current=true]:bg-vert-voile aria-[current=true]:font-medium'
const RETRAIT_PX = 14

/** L'icône et sa teinte, par type de fichier. */
const TYPES: readonly [RegExp, LucideIcon, string][] = [
  [/\.(tsx?|mts|cts)$/i, FileCode2, 'text-(--terminal-bleu)'],
  [/\.(jsx?|mjs|cjs)$/i, FileCode2, 'text-(--terminal-jaune)'],
  [/\.(cs|cshtml|csproj|sln|java|go|rs|py|php|ps1|sh)$/i, FileCode2, 'text-(--terminal-magenta)'],
  [/\.(html?|vue|svelte)$/i, FileCode2, 'text-(--terminal-rouge)'],
  [/\.(css|scss)$/i, FileCode2, 'text-(--terminal-cyan)'],
  [/\.(png|jpe?g|gif|webp|svg|ico|bmp)$/i, FileImage, 'text-(--terminal-vert)'],
  [/\.(md|txt|pdf|docx?)$/i, FileText, 'text-texte-doux'],
  [/\.(sql|db|sqlite)$/i, Database, 'text-(--terminal-cyan)'],
  [/(\.(json|ya?ml|toml|ini|env|config|lock)|^\..+)$/i, FileCog, 'text-texte-doux']
]

function IconeFichier({ nom }: { nom: string }): React.JSX.Element {
  const [, Icone, teinte] = TYPES.find(([motif]) => motif.test(nom)) ?? [
    null,
    FileSimple,
    'text-texte-doux'
  ]
  return <Icone aria-hidden="true" className={cn('size-3.5 shrink-0', teinte)} strokeWidth={1.75} />
}

function Modifie(): React.JSX.Element {
  return (
    <span
      role="img"
      aria-label="Non enregistré"
      title="Non enregistré"
      className="ml-auto size-2 shrink-0 rounded-full bg-vert"
    />
  )
}

function Dossier({
  chemin,
  niveau,
  arbre
}: {
  chemin: string
  niveau: number
  arbre: Arborescence
}): React.JSX.Element | null {
  const entrees = arbre.contenus.get(chemin)
  if (!entrees) return null
  return (
    <ul>
      {entrees.map((entree) => (
        <Entree key={entree.chemin} entree={entree} niveau={niveau} arbre={arbre} />
      ))}
    </ul>
  )
}

function Entree({
  entree: { nom, chemin, type },
  niveau,
  arbre
}: {
  entree: EntreeDossier
  niveau: number
  arbre: Arborescence
}): React.JSX.Element {
  const retrait = { paddingLeft: 6 + niveau * RETRAIT_PX }
  if (type === 'fichier') {
    return (
      <li>
        <button
          type="button"
          aria-current={arbre.choisi === chemin}
          title={chemin}
          onClick={() => arbre.choisir(chemin)}
          style={{ paddingLeft: retrait.paddingLeft + 18 }}
          className={LIGNE}
        >
          <IconeFichier nom={nom} />
          <span className="truncate">{nom}</span>
          {arbre.modifies.has(chemin) && <Modifie />}
        </button>
      </li>
    )
  }
  const ouvert = arbre.ouverts.has(chemin)
  const Icone = ouvert ? FolderOpen : Folder
  return (
    <li>
      <button
        type="button"
        aria-expanded={ouvert}
        title={chemin}
        onClick={() => arbre.basculer(chemin)}
        style={retrait}
        className={LIGNE}
      >
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'size-3 shrink-0 text-texte-pale transition-transform duration-(--duree-etat)',
            ouvert && 'rotate-90'
          )}
          strokeWidth={1.75}
        />
        <Icone
          aria-hidden="true"
          className="size-3.5 shrink-0 text-texte-doux"
          strokeWidth={1.75}
        />
        <span className="truncate">{nom}</span>
      </button>
      {ouvert && <Dossier chemin={chemin} niveau={niveau + 1} arbre={arbre} />}
    </li>
  )
}

/** Onglet « Fichiers » : les dossiers du projet à droite, le fichier choisi à gauche ; à l'étroit,
 *  l'un ou l'autre. */
export function OngletFichiers({ projetId }: { projetId: string }): React.JSX.Element {
  const arbre = useArborescence(projetId)
  const [texte, setTexte] = useState('')
  const recherche = useRechercheFichiers(projetId, texte)
  const { choisi, erreur } = arbre
  const cherche = texte.trim() !== ''
  const probleme = cherche ? recherche.erreur : erreur

  // À l'étroit, la liste et l'aperçu se remplacent : le clavier suit de l'un à l'autre.
  const cadre = useRef<HTMLDivElement>(null)
  const liste = useRef<HTMLElement>(null)
  const precedent = useRef(choisi)
  useEffect(() => {
    const avant = precedent.current
    precedent.current = choisi
    if (avant === choisi) return
    if (choisi === null) {
      liste.current
        ?.querySelector<HTMLElement>(`button[title="${CSS.escape(avant ?? '')}"]`)
        ?.focus()
    } else if (liste.current?.offsetParent === null) {
      cadre.current?.querySelector('button')?.focus()
    }
  }, [choisi])

  return (
    <div ref={cadre} className="@container flex min-h-0 flex-1">
      {choisi ? (
        <ApercuFichier
          key={`${choisi}:${arbre.passe}`}
          projetId={projetId}
          chemin={choisi}
          onFermer={() => arbre.choisir(null)}
        />
      ) : (
        <div className="hidden min-w-0 flex-1 items-center justify-center @min-[600px]:flex">
          <EtatVide
            icone={FileText}
            titre="Choisissez un fichier pour le lire ou le modifier ici."
          />
        </div>
      )}
      <div
        className={cn(
          'min-h-0 min-w-0 flex-1 flex-col border-bordure-ligne @min-[600px]:flex @min-[600px]:max-w-[280px] @min-[600px]:border-l',
          choisi ? 'hidden' : 'flex'
        )}
      >
        <div className="flex h-10 shrink-0 items-center gap-0.5 border-b border-bordure-ligne pr-2 pl-3">
          <Search
            aria-hidden="true"
            className="size-3.5 shrink-0 text-texte-pale"
            strokeWidth={1.75}
          />
          <input
            type="search"
            aria-label="Chercher un fichier"
            placeholder="Chercher un fichier"
            value={texte}
            onChange={(evenement) => setTexte(evenement.target.value)}
            onKeyDown={(evenement) => {
              if (evenement.key === 'Escape') setTexte('')
            }}
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-petite text-texte outline-none placeholder:text-texte-pale"
          />
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Relire les fichiers"
            title="Relire les fichiers"
            onClick={arbre.relire}
          >
            <RefreshCw strokeWidth={1.75} />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Tout replier"
            title="Tout replier"
            disabled={arbre.ouverts.size === 0}
            onClick={arbre.toutReplier}
          >
            <ChevronsDownUp strokeWidth={1.75} />
          </Button>
        </div>
        {probleme && <MessageErreur className="px-3 py-2">{probleme}</MessageErreur>}
        <nav
          ref={liste}
          aria-label="Fichiers du projet"
          className="min-h-0 flex-1 overflow-y-auto p-2"
        >
          {!cherche && <Dossier chemin="" niveau={0} arbre={arbre} />}
          {cherche && recherche.trouves && (
            <Trouves
              {...recherche.trouves}
              choisi={choisi}
              modifies={arbre.modifies}
              onChoisir={arbre.choisir}
            />
          )}
        </nav>
      </div>
    </div>
  )
}

function Trouves({
  chemins,
  incomplet,
  choisi,
  modifies,
  onChoisir
}: {
  chemins: string[]
  incomplet: boolean
  choisi: string | null
  modifies: ReadonlySet<string>
  onChoisir(chemin: string): void
}): React.JSX.Element {
  if (chemins.length === 0) {
    return <p className="px-2 py-2 text-petite text-texte-doux">Aucun fichier ne correspond.</p>
  }
  return (
    <>
      <ul>
        {chemins.map((chemin) => {
          const { nom, dossier } = nomEtDossier(chemin)
          return (
            <li key={chemin}>
              <button
                type="button"
                aria-current={choisi === chemin}
                title={chemin}
                onClick={() => onChoisir(chemin)}
                className={cn(LIGNE, 'pl-2')}
              >
                <IconeFichier nom={nom} />
                <span className="max-w-[70%] shrink-0 truncate">{nom}</span>
                <span className="truncate text-texte-pale">{dossier}</span>
                {modifies.has(chemin) && <Modifie />}
              </button>
            </li>
          )
        })}
      </ul>
      {incomplet && (
        <p className="px-2 py-2 text-petite text-texte-doux">
          D&apos;autres fichiers correspondent : précisez la recherche.
        </p>
      )}
    </>
  )
}
