import { ChevronRight, FileCode2, FileMinus2, FilePlus2 } from 'lucide-react'
import type { FichierModifie, MorceauDiff } from '@shared/contrat'
import { DeltaLignes } from '@renderer/components/DeltaLignes'
import { compter } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { colorer, familleDe, type GenreJeton } from './coloration'

function nomEtDossier(chemin: string): { nom: string; dossier: string } {
  const coupure = chemin.lastIndexOf('/')
  return coupure < 0
    ? { nom: chemin, dossier: '' }
    : { nom: chemin.slice(coupure + 1), dossier: chemin.slice(0, coupure + 1) }
}

/** Les trois derniers dossiers suffisent à reconnaître un fichier ; le chemin entier est au survol. */
function dossierCourt(dossier: string): string {
  const parties = dossier.split('/').filter(Boolean)
  return parties.length > 3 ? `…/${parties.slice(-3).join('/')}/` : dossier
}

function IconeFichier({ fichier }: { fichier: FichierModifie }): React.JSX.Element {
  const Icone =
    fichier.statut === 'ajoute' ? FilePlus2 : fichier.statut === 'supprime' ? FileMinus2 : FileCode2
  return (
    <Icone aria-hidden="true" className="size-3.5 shrink-0 text-texte-doux" strokeWidth={1.75} />
  )
}

const CLASSES_JETON: Record<GenreJeton, string> = {
  mot_cle: 'text-(--terminal-magenta-vif)',
  chaine: 'text-(--terminal-cyan-vif)',
  nombre: 'text-(--terminal-bleu-vif)',
  commentaire: 'text-texte-doux'
}

function Morceau({
  morceau,
  famille
}: {
  morceau: MorceauDiff
  famille: ReturnType<typeof familleDe>
}): React.JSX.Element {
  return (
    <>
      {morceau.sautees > 0 && (
        <div className="border-y border-bordure-ligne bg-fond-page/60 px-3 py-1 font-sans text-petite text-texte-pale">
          {compter(morceau.sautees, 'ligne inchangée', 'lignes inchangées')}
        </div>
      )}
      {morceau.lignes.map((ligne, index) => (
        <div
          key={index}
          className={cn(
            'grid grid-cols-[3.25rem_1fr] border-l-2',
            ligne.type === 'ajout' && 'border-succes-point bg-succes-fond',
            ligne.type === 'suppression' && 'border-danger-point bg-danger-fond',
            ligne.type === 'contexte' && 'border-transparent'
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'pr-3 text-right tabular-nums select-none',
              ligne.type === 'ajout' && 'text-succes-texte',
              ligne.type === 'suppression' && 'text-danger-texte',
              ligne.type === 'contexte' && 'text-texte-pale'
            )}
          >
            {ligne.nouveau ?? ligne.ancien}
          </span>
          <span className="pr-3 break-all whitespace-pre-wrap text-texte">
            <span className="sr-only">
              {ligne.type === 'ajout'
                ? 'Ajoutée : '
                : ligne.type === 'suppression'
                  ? 'Supprimée : '
                  : ''}
            </span>
            {ligne.texte
              ? colorer(ligne.texte, famille).map(({ texte, genre }, rang) =>
                  genre ? (
                    <span key={rang} className={CLASSES_JETON[genre]}>
                      {texte}
                    </span>
                  ) : (
                    texte
                  )
                )
              : ' '}
          </span>
        </div>
      ))}
    </>
  )
}

export function DiffFichier({
  fichier,
  deplie,
  onBasculer,
  refEntete
}: {
  fichier: FichierModifie
  deplie: boolean
  onBasculer: () => void
  refEntete: (element: HTMLElement | null) => void
}): React.JSX.Element {
  const { nom, dossier } = nomEtDossier(fichier.chemin)
  const famille = familleDe(fichier.chemin)
  return (
    <section aria-label={fichier.chemin} className="border-b border-bordure-ligne">
      <button
        ref={refEntete}
        type="button"
        aria-expanded={deplie}
        onClick={onBasculer}
        title={
          fichier.ancienChemin ? `${fichier.ancienChemin} → ${fichier.chemin}` : fichier.chemin
        }
        className="sticky top-0 z-10 flex h-9 w-full items-center gap-2 border-b border-bordure-ligne bg-surface px-3 text-left transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-vert"
      >
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'size-3.5 shrink-0 text-texte-pale transition-transform duration-(--duree-etat)',
            deplie && 'rotate-90'
          )}
        />
        <IconeFichier fichier={fichier} />
        <span className="min-w-0 truncate text-libelle">
          <span className="font-medium text-texte">{nom}</span>
          {dossier && <span className="ml-1.5 text-texte-pale">{dossierCourt(dossier)}</span>}
        </span>
        {fichier.nonSuivi && (
          <span className="shrink-0 rounded-full bg-fond-page px-1.5 text-[11px] text-texte-doux">
            nouveau
          </span>
        )}
        <DeltaLignes
          ajouts={fichier.ajouts}
          suppressions={fichier.suppressions}
          className="ml-auto"
        />
      </button>
      {deplie && (
        <div className="overflow-x-auto py-1 font-mono text-code leading-[1.6]">
          {fichier.binaire ? (
            <p className="px-3 py-2 font-sans text-petite text-texte-doux">
              Fichier binaire : pas de lignes à montrer.
            </p>
          ) : fichier.morceaux.length === 0 ? (
            <p className="px-3 py-2 font-sans text-petite text-texte-doux">
              {fichier.statut === 'renomme'
                ? 'Renommé, sans autre changement.'
                : 'Aucune ligne changée.'}
            </p>
          ) : (
            fichier.morceaux.map((morceau, index) => (
              <Morceau key={index} morceau={morceau} famille={famille} />
            ))
          )}
          {fichier.tronque && (
            <p className="px-3 py-2 font-sans text-petite text-texte-doux">
              Diff coupé : il est trop long pour être affiché en entier.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
