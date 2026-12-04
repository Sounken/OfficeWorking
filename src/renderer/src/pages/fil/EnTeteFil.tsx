import { FolderGit2 } from 'lucide-react'
import type { Agent, EtatAgent, Fil, Projet } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { LIBELLES_ACTIVITE, TON_ACTIVITE } from '@renderer/components/statuts'

interface ProprietesEnTeteFil {
  fil: Fil
  agent: Agent | undefined
  projet: Projet | undefined
  etat: EtatAgent
}

export function EnTeteFil({ fil, agent, projet, etat }: ProprietesEnTeteFil): React.JSX.Element {
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-bordure-ligne px-6">
      {agent && <AvatarAgent agent={agent} taille={34} />}
      <div className="min-w-0 flex-1 leading-tight">
        <h1 className="truncate text-[15px] font-semibold text-texte">{fil.titre}</h1>
        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-petite text-texte-doux">
          <span className="truncate">
            {agent ? (
              <>
                <span className="font-medium text-texte">{agent.nom}</span>, {agent.role}
              </>
            ) : (
              'Agent retiré'
            )}
          </span>
          {projet && (
            <>
              <span aria-hidden="true">·</span>
              <FolderGit2 aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate" title={projet.chemin}>
                <span className="sr-only">Projet </span>
                {projet.nom}
              </span>
            </>
          )}
        </p>
      </div>
      {/* Occupé ailleurs, l'agent ne répondra qu'après : l'en-tête le dit. */}
      {agent && etat.activite !== 'libre' && (
        <PastilleStatut ton={TON_ACTIVITE[etat.activite]} anime={etat.activite === 'travaille'}>
          {LIBELLES_ACTIVITE[etat.activite]}
          {etat.filId !== fil.id && ' ailleurs'}
        </PastilleStatut>
      )}
    </header>
  )
}
