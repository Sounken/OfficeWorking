import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, MessageSquarePlus, SendHorizontal } from 'lucide-react'
import { AGENT_TRANSVERSE_ID, type Agent } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { CLASSES_TON, LIBELLES_ACTIVITE, TON_ACTIVITE } from '@renderer/components/statuts'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/champs'
import { dateRelative, useMaintenant } from '@renderer/lib/dates'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { etatDe, filAOuvrirPour, tacheDe } from '@renderer/moteur/selecteurs'
import { useSessions } from './useSessions'
import { useModales } from './useModales'

/** Contenu du résumé d'un agent. Monté à l'ouverture du popover : le champ repart vide, et tout
 *  le reste se lit dans l'état du moteur, donc suit les événements en direct. */
export function PanneauAgent({
  agent,
  onFermer
}: {
  agent: Agent
  onFermer(): void
}): React.JSX.Element {
  const { etats, missions, fils, projets, actions } = useMoteur()
  const navigate = useNavigate()
  const modales = useModales()
  const sessions = useSessions()
  const maintenant = useMaintenant()
  const [texte, setTexte] = useState('')
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const etat = etatDe(etats, agent.id)
  const { mission, fil } = tacheDe(agent.id, etat, missions, fils)
  const projet = projets.find((candidat) => candidat.id === (mission?.projetId ?? fil?.projetId))
  // La colonne ne liste que les fils du chef : celui d'un autre agent se retrouve ici.
  const filAOuvrir =
    agent.id === AGENT_TRANSVERSE_ID ? fil?.id : (fil?.id ?? filAOuvrirPour(etats, fils, agent.id))
  const ton = CLASSES_TON[TON_ACTIVITE[etat.activite]]

  function ouvrirLeFil(): void {
    onFermer()
    navigate(`/fil/${filAOuvrir}`)
  }

  function ouvrirNouveauFil(): void {
    onFermer()
    if (agent.id === AGENT_TRANSVERSE_ID) void sessions.reprendre()
    else modales.ouvrirNouveauFil(undefined, undefined, agent.id)
  }

  async function envoyer(evenement: FormEvent): Promise<void> {
    evenement.preventDefault()
    const message = texte.trim()
    if (!fil || !message) return
    setEnvoiEnCours(true)
    setErreur(null)
    try {
      await actions.envoyer(fil.id, message)
      onFermer()
      navigate(`/fil/${fil.id}`)
    } catch (e) {
      setErreur(messageErreur(e))
      setEnvoiEnCours(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <AvatarAgent agent={agent} taille={32} />
        <div className="min-w-0">
          <p className="truncate text-sous-titre leading-tight font-semibold">{agent.nom}</p>
          <p className="truncate text-petite text-texte-doux">{agent.role}</p>
        </div>
        <p
          className={cn(
            'ml-auto inline-flex shrink-0 items-center gap-2 rounded-sm px-2 py-0.5 text-petite font-medium',
            ton.pastille
          )}
        >
          <span aria-hidden="true" className={cn('size-1.5 rounded-full', ton.point)} />
          {LIBELLES_ACTIVITE[etat.activite]}
        </p>
      </div>

      <dl className="flex flex-col gap-3 text-libelle">
        <div>
          <dt className="text-petite font-medium text-texte-doux">Sa tâche</dt>
          <dd className="mt-0.5">
            {mission ? (
              <>
                <span className="font-medium">{mission.titre}</span>
                <span className="block text-petite text-texte-doux">
                  {projet ? `${projet.nom} · ` : ''}démarrée{' '}
                  {dateRelative(mission.debut, maintenant)}
                </span>
              </>
            ) : fil ? (
              <>
                <span className="font-medium">Répond dans « {fil.titre} »</span>
                {projet && <span className="block text-petite text-texte-doux">{projet.nom}</span>}
              </>
            ) : (
              <span className="text-texte-doux">Aucune mission en cours.</span>
            )}
          </dd>
        </div>
        {etat.detail && (
          <div>
            <dt className="text-petite font-medium text-texte-doux">En ce moment</dt>
            <dd className="mt-0.5 break-words">{etat.detail}</dd>
          </div>
        )}
      </dl>

      {fil ? (
        <>
          <Button variant="outline" size="sm" onClick={ouvrirLeFil} className="self-start">
            Ouvrir son fil
            <ArrowRight aria-hidden="true" />
          </Button>
          <form onSubmit={envoyer} className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Input
                aria-label={`Écrire à ${agent.nom}`}
                placeholder="Lui écrire…"
                value={texte}
                onChange={(e) => setTexte(e.target.value)}
                disabled={envoiEnCours}
                className="h-8 min-w-0 flex-1 text-libelle"
              />
              <Button
                type="submit"
                size="icon-sm"
                disabled={envoiEnCours || texte.trim() === ''}
                aria-label="Envoyer"
              >
                <SendHorizontal aria-hidden="true" />
              </Button>
            </div>
            {erreur && (
              <p role="alert" className="text-petite text-danger-texte">
                {erreur}
              </p>
            )}
          </form>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          {filAOuvrir && (
            <Button variant="outline" size="sm" onClick={ouvrirLeFil}>
              Ouvrir son dernier fil
              <ArrowRight aria-hidden="true" />
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={ouvrirNouveauFil}>
            <MessageSquarePlus aria-hidden="true" />
            {filAOuvrir ? 'Nouveau fil' : 'Lui écrire'}
          </Button>
        </div>
      )}
    </div>
  )
}
