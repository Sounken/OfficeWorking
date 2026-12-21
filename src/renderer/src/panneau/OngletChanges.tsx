import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  FileCode2,
  FileMinus2,
  FilePlus2,
  GitBranch,
  GitPullRequestArrow,
  RefreshCw
} from 'lucide-react'
import type { CopieDuProjet, FichierModifie, MorceauDiff } from '@shared/contrat'
import { EtatVide } from '@renderer/components/EtatVide'
import { messageErreur } from '@renderer/lib/erreurs'
import { compter } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { actionsPanneau, usePanneau } from './etat-panneau'

/** Les changements se relisent pendant que l'agent travaille : relus à ce rythme, panneau visible. */
const RELECTURE_MS = 4000

function DeltaLignes({
  ajouts,
  suppressions,
  className
}: {
  ajouts: number
  suppressions: number
  className?: string
}): React.JSX.Element {
  return (
    <span className={cn('shrink-0 font-mono text-petite tabular-nums', className)}>
      <span className="text-succes-texte">+{ajouts}</span>{' '}
      <span className="text-danger-texte">−{suppressions}</span>
      <span className="sr-only">
        {' '}
        ({compter(ajouts, 'ligne ajoutée', 'lignes ajoutées')},{' '}
        {compter(suppressions, 'ligne supprimée', 'lignes supprimées')})
      </span>
    </span>
  )
}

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
  return <Icone aria-hidden="true" className="size-3.5 shrink-0 text-texte-doux" strokeWidth={1.75} />
}

function Morceau({ morceau }: { morceau: MorceauDiff }): React.JSX.Element {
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
            className="pr-3 text-right text-texte-pale tabular-nums select-none"
          >
            {ligne.nouveau ?? ligne.ancien}
          </span>
          <span className="pr-3 break-all whitespace-pre-wrap text-texte">
            <span className="sr-only">
              {ligne.type === 'ajout' ? 'Ajoutée : ' : ligne.type === 'suppression' ? 'Supprimée : ' : ''}
            </span>
            {ligne.texte || ' '}
          </span>
        </div>
      ))}
    </>
  )
}

function DiffFichier({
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
  return (
    <section aria-label={fichier.chemin} className="border-b border-bordure-ligne">
      <button
        ref={refEntete}
        type="button"
        aria-expanded={deplie}
        onClick={onBasculer}
        title={fichier.ancienChemin ? `${fichier.ancienChemin} → ${fichier.chemin}` : fichier.chemin}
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
              {fichier.statut === 'renomme' ? 'Renommé, sans autre changement.' : 'Aucune ligne changée.'}
            </p>
          ) : (
            fichier.morceaux.map((morceau, index) => <Morceau key={index} morceau={morceau} />)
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

function BoutonCopierLien({ lien }: { lien: string }): React.JSX.Element {
  const [copie, setCopie] = useState(false)
  useEffect(() => {
    if (!copie) return
    const minuterie = setTimeout(() => setCopie(false), 1800)
    return () => clearTimeout(minuterie)
  }, [copie])
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard.writeText(lien).then(() => setCopie(true))}
      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-bordure px-2.5 text-petite text-texte-doux transition-colors duration-(--duree-etat) hover:border-bordure-forte hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
    >
      {copie ? (
        <Check aria-hidden="true" className="size-3.5 text-succes-texte" strokeWidth={2} />
      ) : (
        <Copy aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
      )}
      {copie ? 'Lien copié' : 'Copier le lien'}
    </button>
  )
}

/** La copie de travail choisie : sa branche, son total, et de quoi la partager (décision du
 *  18/12/2026 : partage par Git, sans serveur). */
function EnTeteCopie({ copie }: { copie: CopieDuProjet }): React.JSX.Element {
  const liens = copie.liens
  const site = liens?.hebergeur === 'github' ? 'GitHub' : 'Gitea'
  return (
    <div className="space-y-2 border-b border-bordure-ligne px-3 py-3">
      <div className="flex min-w-0 items-center gap-2 text-libelle">
        <GitBranch aria-hidden="true" className="size-4 shrink-0 text-texte-doux" strokeWidth={1.75} />
        <span className="truncate font-medium text-texte" title={copie.dossier}>
          {copie.branche ?? 'Copie détachée'}
        </span>
        <span className="shrink-0 text-petite text-texte-pale">
          {copie.principale ? 'non commité' : `depuis ${copie.comparaison}`}
        </span>
        <DeltaLignes ajouts={copie.ajouts} suppressions={copie.suppressions} className="ml-auto" />
      </div>
      {liens && (
        <div className="flex flex-wrap items-center gap-1.5">
          <BoutonCopierLien lien={liens.branche} />
          <a
            href={liens.comparaison}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-bordure px-2.5 text-petite text-texte-doux transition-colors duration-(--duree-etat) hover:border-bordure-forte hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
          >
            <GitPullRequestArrow aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
            Ouvrir une PR sur {site}
            <ExternalLink aria-hidden="true" className="size-3 text-texte-pale" strokeWidth={1.75} />
          </a>
          {!liens.poussee && (
            <p className="w-full text-petite text-attention-texte">
              Branche pas encore poussée : les liens ne mèneront à rien tant qu&apos;elle ne l&apos;est
              pas.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

interface ProprietesOngletChanges {
  projetId: string
}

/** Onglet « Changes » : les copies de travail du projet et le diff de celle choisie, relus
 *  pendant que l'agent travaille. */
export function OngletChanges({ projetId }: ProprietesOngletChanges): React.JSX.Element {
  const { fichierCible } = usePanneau()
  const [copies, setCopies] = useState<CopieDuProjet[] | null>(null)
  const [dossier, setDossier] = useState<string | null>(null)
  const [fichiers, setFichiers] = useState<FichierModifie[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [replies, setReplies] = useState<Set<string>>(new Set())
  const [relecture, setRelecture] = useState(0)
  const entetes = useRef(new Map<string, HTMLElement>())
  const liste = useRef<HTMLDivElement>(null)

  const copie = copies?.find((candidate) => candidate.dossier === dossier) ?? copies?.[0] ?? null

  const relire = useCallback(() => setRelecture((n) => n + 1), [])

  useEffect(() => {
    const minuterie = setInterval(() => {
      if (document.visibilityState === 'visible') relire()
    }, RELECTURE_MS)
    return () => clearInterval(minuterie)
  }, [relire])

  useEffect(() => {
    let actuel = true
    window.bureau.changements.copies(projetId).then(
      (lues) => {
        if (actuel) setCopies(lues)
      },
      (raison: unknown) => {
        if (actuel) setErreur(messageErreur(raison))
      }
    )
    return () => {
      actuel = false
    }
  }, [projetId, relecture])

  // Un fichier cliqué dans le fil se déplie, même replié à la main (ajusté au rendu, pas dans
  // un effet). Une fois montré, la cible repasse à null : un nouveau clic sur lui se reprend.
  const [cibleTraitee, setCibleTraitee] = useState<string | null>(null)
  if (fichierCible !== cibleTraitee && (fichierCible === null || fichiers !== null)) {
    setCibleTraitee(fichierCible)
    const vise = fichierCible
      ? fichiers?.find((f) => f.chemin === fichierCible || fichierCible.endsWith(f.chemin))
      : undefined
    if (vise && replies.has(vise.chemin)) {
      const apres = new Set(replies)
      apres.delete(vise.chemin)
      setReplies(apres)
    }
  }

  const dossierLu = copie?.dossier ?? null
  useEffect(() => {
    if (!dossierLu) return
    let actuel = true
    window.bureau.changements.lire(projetId, dossierLu).then(
      (lus) => {
        if (!actuel) return
        setFichiers(lus)
        setErreur(null)
      },
      (raison: unknown) => {
        if (actuel) setErreur(messageErreur(raison))
      }
    )
    return () => {
      actuel = false
    }
  }, [projetId, dossierLu, relecture])

  // Un fichier cliqué dans le fil : déplié, et amené en haut du panneau.
  useEffect(() => {
    if (!fichierCible || !fichiers) return
    const vise = fichiers.find(
      (fichier) => fichier.chemin === fichierCible || fichierCible.endsWith(fichier.chemin)
    )
    if (vise) {
      // Seule la liste défile : `scrollIntoView` ferait aussi glisser la fenêtre entière.
      requestAnimationFrame(() => {
        const section = entetes.current.get(vise.chemin)?.parentElement
        if (section && liste.current) liste.current.scrollTop = section.offsetTop
      })
    }
    actionsPanneau.fichierMontre()
  }, [fichierCible, fichiers])

  if (copies !== null && copies.length === 0) {
    return (
      <EtatVide
        className="flex-1"
        icone={GitBranch}
        titre="Pas de dépôt Git ici."
        description="Les changements se lisent par Git : ce projet n'en a pas, ou Git n'a pas répondu."
      />
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {copies && copies.length > 1 && (
        <div className="border-b border-bordure-ligne px-2 py-2">
          <p className="px-1 pb-1 text-petite text-texte-pale">Copies de travail</p>
          <ul className="space-y-px">
            {copies.map((candidate) => (
              <li key={candidate.dossier}>
                <button
                  type="button"
                  aria-pressed={candidate.dossier === copie?.dossier}
                  onClick={() => {
                    setDossier(candidate.dossier)
                    setFichiers(null)
                  }}
                  title={candidate.dossier}
                  className={cn(
                    'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-libelle transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-vert',
                    candidate.dossier === copie?.dossier
                      ? 'bg-vert-voile text-texte'
                      : 'text-texte-doux hover:bg-fond-survol hover:text-texte'
                  )}
                >
                  <GitBranch aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">
                    {candidate.principale ? 'Dossier du projet' : (candidate.branche ?? 'Copie détachée')}
                  </span>
                  <DeltaLignes
                    ajouts={candidate.ajouts}
                    suppressions={candidate.suppressions}
                    className="ml-auto"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {copie && <EnTeteCopie copie={copie} />}
      <div className="flex shrink-0 items-center justify-between px-3 py-1.5 text-petite text-texte-pale">
        <span aria-live="polite">
          {fichiers === null
            ? 'Lecture des changements…'
            : compter(fichiers.length, 'fichier changé', 'fichiers changés')}
        </span>
        <button
          type="button"
          onClick={relire}
          aria-label="Relire les changements"
          title="Relire les changements"
          className="inline-flex size-6 items-center justify-center rounded-full hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
        >
          <RefreshCw aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        </button>
      </div>
      {erreur && <p className="px-3 pb-2 text-petite text-danger-texte">{erreur}</p>}
      <div ref={liste} className="relative min-h-0 flex-1 overflow-y-auto">
        {fichiers?.length === 0 && (
          <p className="px-3 py-6 text-center text-libelle text-texte-doux">
            {copie?.principale
              ? 'Rien de modifié depuis le dernier commit.'
              : 'Cette branche ne change rien.'}
          </p>
        )}
        {fichiers?.map((fichier) => (
          <DiffFichier
            key={fichier.chemin}
            fichier={fichier}
            deplie={!replies.has(fichier.chemin)}
            onBasculer={() =>
              setReplies((avant) => {
                const apres = new Set(avant)
                if (apres.has(fichier.chemin)) apres.delete(fichier.chemin)
                else apres.add(fichier.chemin)
                return apres
              })
            }
            refEntete={(element) => {
              if (element) entetes.current.set(fichier.chemin, element)
              else entetes.current.delete(fichier.chemin)
            }}
          />
        ))}
      </div>
    </div>
  )
}
