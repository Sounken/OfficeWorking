import { useState } from 'react'
import { FolderGit2, Pencil } from 'lucide-react'
import type { Agent, EtatAgent, Fil, Projet } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { ChampTitreFil } from '@renderer/components/ChampTitreFil'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { LIBELLES_ACTIVITE, TON_ACTIVITE } from '@renderer/components/statuts'
import { Button } from '@renderer/components/ui/button'

interface ProprietesEnTeteFil {
  fil: Fil
  agent: Agent | undefined
  projet: Projet | undefined
  etat: EtatAgent
}

export function EnTeteFil({ fil, agent, projet, etat }: ProprietesEnTeteFil): React.JSX.Element {
  const [renommage, setRenommage] = useState(false)

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-bordure-ligne px-6">
      {agent && <AvatarAgent agent={agent} taille={34} />}
      <div className="min-w-0 flex-1 leading-tight">
        {renommage ? (
          <ChampTitreFil
            // Une saisie neuve à chaque ouverture, et si le fil change sous le champ.
            key={fil.id}
            filId={fil.id}
            titre={fil.titre}
            onFin={() => setRenommage(false)}
            className="-ml-1.5 max-w-[560px] text-[15px] font-semibold"
          />
        ) : (
          <div className="group/titre flex min-w-0 items-center gap-1">
            <h1
              className="truncate text-[15px] font-semibold text-texte"
              title="Double-cliquer pour renommer"
              onDoubleClick={() => setRenommage(true)}
            >
              {fil.titre}
            </h1>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Renommer le fil ${fil.titre}`}
              onClick={() => setRenommage(true)}
              className="shrink-0 text-texte-pale opacity-0 transition-opacity duration-(--duree-etat) group-hover/titre:opacity-100 hover:text-texte focus-visible:opacity-100"
            >
              <Pencil strokeWidth={1.75} />
            </Button>
          </div>
        )}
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
