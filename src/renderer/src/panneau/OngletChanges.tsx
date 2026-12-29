import { useEffect, useRef, useState } from 'react'
import { GitBranch, RefreshCw } from 'lucide-react'
import { DeltaLignes } from '@renderer/components/DeltaLignes'
import { EtatVide } from '@renderer/components/EtatVide'
import { compter } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { ActionsDepot } from './ActionsDepot'
import { changementDuFichier, copieDuFichier } from './copie-du-fichier'
import { DiffFichier } from './DiffFichier'
import { EnTeteCopie } from './EnTeteCopie'
import { actionsPanneau, usePanneau } from './etat-panneau'
import { useChangements } from './useChangements'

interface ProprietesOngletChanges {
  projetId: string
}

/** Onglet « Changes » : les copies de travail du projet et le diff de celle choisie, relus
 *  pendant que l'agent travaille. */
export function OngletChanges({ projetId }: ProprietesOngletChanges): React.JSX.Element {
  const { fichierCible, copieChoisie } = usePanneau()
  const { copies, fichiers, erreur, demande, agentAuTravail, relire } = useChangements(
    projetId,
    copieChoisie,
    actionsPanneau.choisirCopie
  )
  const [replies, setReplies] = useState<Set<string>>(new Set())
  const entetes = useRef(new Map<string, HTMLElement>())
  const liste = useRef<HTMLDivElement>(null)

  const copie =
    copies?.find((candidate) => candidate.dossier === copieChoisie) ?? copies?.[0] ?? null

  // Un fichier modifié par une mission est dans sa copie de travail : on y passe d'abord. Tant que
  // les copies ne sont pas lues, on ne sait pas où il est : le diff peut arriver avant elles.
  const copieVisee =
    fichierCible && copies ? copieDuFichier(copies, fichierCible)?.dossier : undefined
  const bonneCopie = copie !== null && (copieVisee === undefined || copieVisee === copie.dossier)
  useEffect(() => {
    if (bonneCopie || !copieVisee) return
    actionsPanneau.choisirCopie(copieVisee === copies?.[0]?.dossier ? null : copieVisee)
  }, [bonneCopie, copieVisee, copies])

  // Un fichier cliqué dans le fil se déplie, même replié à la main (ajusté au rendu, pas dans
  // un effet). Une fois montré, la cible repasse à null : un nouveau clic sur lui se reprend.
  const [cibleTraitee, setCibleTraitee] = useState<string | null>(null)
  /** Fichier cliqué dans le fil qui n'a plus de changement ici : il a pu être commité depuis. */
  const [absent, setAbsent] = useState<string | null>(null)
  if (fichierCible !== cibleTraitee && (fichierCible === null || (fichiers && bonneCopie))) {
    setCibleTraitee(fichierCible)
    const vise =
      fichierCible && copies && copie && fichiers
        ? changementDuFichier(copies, copie, fichiers, fichierCible)
        : undefined
    if (fichierCible) setAbsent(vise ? null : fichierCible)
    if (vise && replies.has(vise.chemin)) {
      const apres = new Set(replies)
      apres.delete(vise.chemin)
      setReplies(apres)
    }
  }

  // Un fichier cliqué dans le fil : déplié, et amené en haut du panneau.
  useEffect(() => {
    if (!fichierCible || !fichiers || !copies || !copie || !bonneCopie) return
    const vise = changementDuFichier(copies, copie, fichiers, fichierCible)
    if (vise) {
      // Seule la liste défile : `scrollIntoView` ferait aussi glisser la fenêtre entière.
      requestAnimationFrame(() => {
        const section = entetes.current.get(vise.chemin)?.parentElement
        if (section && liste.current) liste.current.scrollTop = section.offsetTop
      })
    }
    actionsPanneau.fichierMontre()
  }, [fichierCible, fichiers, copies, copie, bonneCopie])

  if (copies !== null && copies.length === 0) {
    return (
      <EtatVide
        className="flex-1"
        icone={GitBranch}
        titre="Pas de dépôt Git ici."
        description="Les changements se lisent par Git, et ce projet n'en a pas."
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
                    setAbsent(null)
                    actionsPanneau.choisirCopie(candidate.principale ? null : candidate.dossier)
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
                    {candidate.principale
                      ? 'Dossier du projet'
                      : (candidate.branche ?? 'Copie détachée')}
                  </span>
                  {candidate.illisible ? (
                    <span className="ml-auto shrink-0 text-petite text-attention-texte">
                      illisible
                    </span>
                  ) : (
                    <DeltaLignes
                      ajouts={candidate.ajouts}
                      suppressions={candidate.suppressions}
                      className="ml-auto"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {copie && <EnTeteCopie copie={copie} />}
      {copie && (
        <ActionsDepot
          key={copie.dossier}
          projetId={projetId}
          dossier={copie.dossier}
          demande={demande}
          agentAuTravail={agentAuTravail}
          onRelire={relire}
        />
      )}
      <div className="flex shrink-0 items-center justify-between px-3 py-1.5 text-petite text-texte-pale">
        <span aria-live="polite">
          {fichiers === null
            ? erreur
              ? 'Changements non lus'
              : 'Lecture des changements…'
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
      {absent && (
        <p role="status" className="px-3 pb-2 text-petite [overflow-wrap:anywhere] text-texte-doux">
          Plus rien à montrer pour {absent} : ses changements ont pu être commités ou annulés.
        </p>
      )}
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
