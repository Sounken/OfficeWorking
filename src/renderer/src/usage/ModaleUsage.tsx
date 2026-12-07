import type { ConsommationJour, Quota } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { echeance, useMaintenant } from '@renderer/lib/dates'
import { formaterCout, formaterJetons, formaterPourcentage } from '@renderer/lib/format'
import { nomModele } from '@renderer/lib/modeles'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { BarreQuota } from './BarreQuota'
import { useUsage, type Usage } from './useUsage'

interface ProprietesModaleUsage {
  ouverte: boolean
  onFermer(): void
}

/** Le détail de l'usage : dépense du jour par modèle et par agent, semaine écoulée, limites
 *  de l'abonnement. */
export function ModaleUsage({ ouverte, onFermer }: ProprietesModaleUsage): React.JSX.Element {
  return (
    <Dialog open={ouverte} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent className="flex flex-col sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Usage</DialogTitle>
          <DialogDescription>
            Dépense estimée au tarif de l&apos;API. Avec l&apos;abonnement, rien n&apos;est facturé
            au tour : ces montants servent à comparer.
          </DialogDescription>
        </DialogHeader>
        <ContenuUsage />
      </DialogContent>
    </Dialog>
  )
}

function ContenuUsage(): React.JSX.Element | null {
  const lecture = useUsage()
  if (lecture.etat === 'en_cours') return null
  if (lecture.etat === 'erreur') {
    return (
      <p role="alert" className="text-libelle text-danger-texte">
        L&apos;usage n&apos;a pas pu être lu : {lecture.message}
      </p>
    )
  }
  return <DetailUsage usage={lecture.usage} />
}

const TITRE_SECTION = 'text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase'
/** Cinq lignes, puis la liste défile dans son bloc ; la marge de droite garde les montants hors
 *  de la barre de défilement. */
const LISTE = 'mt-2 max-h-[16.25rem] space-y-px overflow-y-auto pr-1.5'
const LIGNE = 'flex items-center gap-2.5 rounded-md py-1.5 text-libelle'

function DetailUsage({ usage }: { usage: Usage }): React.JSX.Element {
  const { equipe } = useMoteur()
  const { consommation, quotas } = usage
  const { aujourdhui, parModele, parAgent, septDerniersJours } = consommation

  return (
    <div className="cascade-champs -mx-1 flex min-h-0 flex-col gap-6 overflow-y-auto px-1 select-text">
      <div className="flex items-end justify-between gap-6">
        <div>
          <p className="text-libelle text-texte-doux">Aujourd&apos;hui</p>
          <p className="mt-0.5 text-[30px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
            {formaterCout(aujourdhui.coutUsd)}
          </p>
          <p className="mt-1.5 text-petite text-texte-pale">{formaterJetons(aujourdhui.jetons)}</p>
        </div>
        <SemaineEcoulee jours={septDerniersJours} />
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-6">
        <section aria-labelledby="usage-par-modele">
          <h3 id="usage-par-modele" className={TITRE_SECTION}>
            Par modèle
          </h3>
          {parModele.length === 0 ? (
            <AucunTour />
          ) : (
            <ul className={LISTE}>
              {parModele.map(({ modele, coutUsd, jetons }) => (
                <li key={modele} className={LIGNE}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-texte" title={modele}>
                      {nomModele(modele)}
                    </span>
                    <span className="block text-petite text-texte-pale">
                      {formaterJetons(jetons)}
                    </span>
                  </span>
                  <span className="tabular-nums text-texte">{formaterCout(coutUsd)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="usage-par-agent">
          <h3 id="usage-par-agent" className={TITRE_SECTION}>
            Par agent
          </h3>
          {parAgent.length === 0 ? (
            <AucunTour />
          ) : (
            <ul className={LISTE}>
              {parAgent.map(({ agentId, coutUsd, jetons }) => {
                const agent = agentParId(equipe, agentId)
                return (
                  <li key={agentId} className={LIGNE}>
                    {agent && <AvatarAgent agent={agent} taille={26} />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-texte">
                        {agent?.nom ?? 'Agent retiré'}
                      </span>
                      <span className="block text-petite text-texte-pale">
                        {formaterJetons(jetons)}
                      </span>
                    </span>
                    <span className="tabular-nums text-texte">{formaterCout(coutUsd)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="usage-limites">
        <h3 id="usage-limites" className={TITRE_SECTION}>
          Limites de l&apos;abonnement
        </h3>
        {quotas.length === 0 ? (
          <p className="mt-2 text-libelle text-texte-doux">
            Claude Code les communique pendant un tour : elles s&apos;afficheront au prochain.
          </p>
        ) : (
          <ul className="mt-2.5 grid grid-cols-2 gap-x-8 gap-y-4">
            {quotas.map((quota) => (
              <LigneQuota key={quota.cle} quota={quota} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function AucunTour(): React.JSX.Element {
  return <p className="mt-2 text-libelle text-texte-doux">Aucun tour aujourd&apos;hui.</p>
}

function LigneQuota({ quota }: { quota: Quota }): React.JSX.Element {
  const maintenant = useMaintenant()
  return (
    <li>
      <p className="flex items-baseline justify-between gap-3 text-libelle">
        <span className="font-medium text-texte">{quota.libelle}</span>
        <span className="tabular-nums text-texte-doux">
          {formaterPourcentage(quota.pourcentage)} utilisés
        </span>
      </p>
      <BarreQuota quota={quota} className="mt-1.5" />
      {quota.remiseAZero && (
        <p className="mt-1 text-petite text-texte-pale">
          Remise à zéro {echeance(quota.remiseAZero, maintenant)}
        </p>
      )}
    </li>
  )
}

const formatJourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' })
const formatJourLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric' })

/** Midi : le jour reste le bon quelle que soit l'heure d'été ou d'hiver. */
function dateDuJour(jour: string): Date {
  return new Date(`${jour}T12:00:00`)
}

/** La dépense des sept derniers jours, en colonnes ; la dernière est aujourd'hui. */
function SemaineEcoulee({ jours }: { jours: ConsommationJour[] }): React.JSX.Element {
  const maximum = Math.max(...jours.map(({ coutUsd }) => coutUsd))
  return (
    <ol aria-label="Dépense des sept derniers jours" className="flex h-[68px] items-end gap-2">
      {jours.map(({ jour, coutUsd }, rang) => {
        const date = dateDuJour(jour)
        const dernier = rang === jours.length - 1
        return (
          <li
            key={jour}
            title={`${formatJourLong.format(date)} : ${formaterCout(coutUsd)}`}
            className="flex h-full w-5 flex-col items-center justify-end gap-1"
          >
            <span className="sr-only">
              {formatJourLong.format(date)} : {formaterCout(coutUsd)}
            </span>
            <span
              aria-hidden="true"
              className={cn('w-full rounded-[3px]', coutUsd > 0 ? 'bg-anis' : 'bg-bordure')}
              // Un jour sans dépense garde un trait : la colonne ne disparaît pas.
              style={{ height: maximum > 0 ? `max(2px, ${(coutUsd / maximum) * 100}%)` : 2 }}
            />
            <span
              aria-hidden="true"
              className={cn(
                'text-[10.5px] leading-none uppercase',
                dernier ? 'font-semibold text-texte' : 'text-texte-pale'
              )}
            >
              {formatJourCourt.format(date)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
