import type { ReactNode } from 'react'
import type { SyntheseConsommation } from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { formaterCout, formaterNombreJetons, formaterPourcentage } from '@renderer/lib/format'
import { nomModele } from '@renderer/lib/modeles'
import { agentParId } from '@renderer/moteur/selecteurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { Carte } from './Carte'
import { partDuTotal } from './mise-en-forme'

interface LigneRepartition {
  cle: string
  /** Avatar de l'agent, à gauche du nom ; absent pour un modèle. */
  visuel?: ReactNode
  /** Prénom de l'agent ou nom du modèle, au-dessus de la barre de part. */
  libelle: ReactNode
  /** Couleur de la barre de part : la teinte de l'agent, ou le vert anis des graphiques. */
  couleur: string
  part: number
  coutUsd: number
  jetons: number
}

/** Part de chaque élément dans le total du jour : le coût, ou les jetons si rien n'a coûté. */
function partsDuJour<T extends { coutUsd: number; jetons: number }>(
  elements: T[],
  synthese: SyntheseConsommation
): (T & { part: number })[] {
  const { coutUsd, jetons } = synthese.aujourdhui
  return elements.map((element) => ({
    ...element,
    part: coutUsd > 0 ? partDuTotal(element.coutUsd, coutUsd) : partDuTotal(element.jetons, jetons)
  }))
}

interface ProprietesBloc {
  synthese: SyntheseConsommation
  rang: number
}

/** Classement des agents du jour, chacun dans sa teinte. */
export function BlocParAgent({ synthese, rang }: ProprietesBloc): React.JSX.Element {
  const { equipe } = useMoteur()
  const lignes = partsDuJour(synthese.parAgent, synthese).map((conso): LigneRepartition => {
    const agent = agentParId(equipe, conso.agentId)
    return {
      cle: conso.agentId,
      visuel: agent ? <AvatarAgent agent={agent} taille={26} /> : <AvatarSupprime />,
      libelle: agent ? (
        <span className="block truncate font-medium text-texte" title={agent.nom}>
          {agent.nom}
        </span>
      ) : (
        // Agent supprimé depuis : son identifiant reste lisible.
        <span className="block truncate">
          <span className="font-mono text-code text-texte">{conso.agentId}</span>
          <span className="ml-1.5 text-petite text-texte-pale">supprimé</span>
        </span>
      ),
      couleur: agent ? COULEURS_TEINTE[agent.teinte].point : 'var(--neutre-point)',
      part: conso.part,
      coutUsd: conso.coutUsd,
      jetons: conso.jetons
    }
  })
  return (
    <Carte titre="Par agent" rang={rang} aside={agentsActifs(lignes.length)}>
      <TableauRepartition colonne="Agent" lignes={lignes} />
    </Carte>
  )
}

function agentsActifs(nombre: number): string {
  return nombre > 1 ? `${nombre} agents aujourd’hui` : '1 agent aujourd’hui'
}

/** Coût et jetons du jour par modèle. */
export function BlocParModele({ synthese, rang }: ProprietesBloc): React.JSX.Element {
  const lignes = partsDuJour(synthese.parModele, synthese).map((conso): LigneRepartition => ({
    cle: conso.modele,
    libelle: (
      <span className="block truncate font-medium text-texte" title={conso.modele}>
        {nomModele(conso.modele)}
      </span>
    ),
    couleur: 'var(--anis)',
    part: conso.part,
    coutUsd: conso.coutUsd,
    jetons: conso.jetons
  }))
  return (
    <Carte titre="Par modèle" rang={rang}>
      <TableauRepartition colonne="Modèle" lignes={lignes} />
    </Carte>
  )
}

function AvatarSupprime(): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-[26px] shrink-0 items-center justify-center rounded-md border border-dashed border-bordure-forte text-petite text-texte-pale"
    >
      ?
    </span>
  )
}

const ENTETE = 'sticky top-0 z-10 bg-surface py-1.5 font-semibold'

/** Tableau commun aux deux répartitions. Cinq lignes visibles, les suivantes défilent dans
 *  le bloc sous un en-tête qui reste en place. */
function TableauRepartition({
  colonne,
  lignes
}: {
  colonne: string
  lignes: LigneRepartition[]
}): React.JSX.Element {
  return (
    <div className="max-h-[252px] flex-1 overflow-y-auto px-5 pb-3">
      <table className="w-full table-fixed border-separate border-spacing-0 tabular-nums">
        <thead>
          <tr className="text-entete tracking-[0.06em] text-texte-pale uppercase">
            <th scope="col" className={`${ENTETE} text-left`}>
              {colonne}
            </th>
            <th scope="col" className={`${ENTETE} w-[52px] text-right`}>
              Part
            </th>
            <th scope="col" className={`${ENTETE} w-[72px] text-right`}>
              Coût
            </th>
            <th scope="col" className={`${ENTETE} w-[64px] text-right`}>
              Jetons
            </th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={ligne.cle}>
              <th
                scope="row"
                className="h-10 border-t border-bordure-ligne pr-3 text-left font-normal"
              >
                <span className="flex items-center gap-2.5">
                  {ligne.visuel}
                  <span className="min-w-0 flex-1 leading-tight">
                    {ligne.libelle}
                    <span aria-hidden="true" className="mt-1 block h-1 rounded-full bg-neutre-fond">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.min(ligne.part, 100)}%`,
                          backgroundColor: ligne.couleur
                        }}
                      />
                    </span>
                  </span>
                </span>
              </th>
              <td className="border-t border-bordure-ligne text-right text-libelle text-texte-doux">
                {formaterPourcentage(ligne.part)}
              </td>
              <td className="border-t border-bordure-ligne text-right font-medium text-texte">
                {formaterCout(ligne.coutUsd)}
              </td>
              <td className="border-t border-bordure-ligne text-right text-libelle text-texte-doux">
                {formaterNombreJetons(ligne.jetons)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
