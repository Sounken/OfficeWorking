import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, GitBranch, GitPullRequestArrow } from 'lucide-react'
import type { CopieDuProjet } from '@shared/contrat'
import { DeltaLignes } from '@renderer/components/DeltaLignes'
import { compter } from '@renderer/lib/format'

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
export function EnTeteCopie({ copie }: { copie: CopieDuProjet }): React.JSX.Element {
  const liens = copie.liens
  const site = liens?.hebergeur === 'github' ? 'GitHub' : 'Gitea'
  return (
    <div className="space-y-2 border-b border-bordure-ligne px-3 py-3">
      <div className="flex min-w-0 items-center gap-2 text-libelle">
        <GitBranch
          aria-hidden="true"
          className="size-4 shrink-0 text-texte-doux"
          strokeWidth={1.75}
        />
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
            <ExternalLink
              aria-hidden="true"
              className="size-3 text-texte-pale"
              strokeWidth={1.75}
            />
          </a>
          {!liens.poussee && (
            <p className="w-full text-petite text-attention-texte">
              Branche pas encore poussée : les liens ne mèneront à rien tant qu&apos;elle ne
              l&apos;est pas.
            </p>
          )}
          {liens.commitsAPousser > 0 && (
            <p className="w-full text-petite text-attention-texte">
              {compter(
                liens.commitsAPousser,
                'commit reste à pousser',
                'commits restent à pousser'
              )}{' '}
              : le lien montre la branche sans {liens.commitsAPousser === 1 ? 'lui' : 'eux'}.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
