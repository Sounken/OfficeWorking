import { Fragment, useEffect, useLayoutEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { MessageSquareOff } from 'lucide-react'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import { useMoteur } from '@renderer/moteur/contexte'
import { marquerLu } from '@renderer/moteur/fils-lus'
import {
  agentDuFil,
  alerteDuFil,
  etatDe,
  occupeDansLeFil,
  tourEnCours
} from '@renderer/moteur/selecteurs'
import { actionsPanneau } from '@renderer/panneau/etat-panneau'
import { BandeauBoucle } from './BandeauBoucle'
import { FilMessages } from './FilMessages'
import { MessagesEnAttente } from './MessagesEnAttente'
import { Saisie } from './Saisie'

/** Route `/fil/:filId` : la conversation avec un agent. Son en-tête est dans la barre du haut
 *  de la coquille (`BarreDuHaut`). */
export function PageFil(): React.JSX.Element {
  const { filId = '' } = useParams()
  // `?message=…` : le message trouvé par la recherche, où le fil s'ouvre.
  const [parametres] = useSearchParams()
  const {
    fils,
    espaces,
    equipe,
    etats,
    messages,
    erreursMessages,
    files,
    alertesBoucle,
    missions,
    actions
  } = useMoteur()

  // À chaque ouverture : les messages gardés en mémoire s'affichent tout de suite, puis
  // l'instantané du moteur les remplace.
  useEffect(() => {
    void actions.chargerMessages(filId)
  }, [filId, actions])

  const fil = fils.find((candidat) => candidat.id === filId)
  const outil = espaces.find((espace) => espace.id === fil?.espaceId)?.outil ?? null
  // Fermé aussi en quittant : revenir au même fil depuis l'accueil l'ouvre comme la première fois.
  useLayoutEffect(() => {
    actionsPanneau.entrerDans(filId, outil)
    return actionsPanneau.fermer
  }, [filId, outil])

  // L'agent montre une page dans ce fil : le panneau s'ouvre dessus.
  useEffect(
    () =>
      window.bureau.surEvenement((evenement) => {
        if (evenement.type === 'vue_web_a_montrer' && evenement.filId === filId) {
          actionsPanneau.montrer(evenement.vue)
        }
      }),
    [filId]
  )

  // Lu quand la fenêtre a le focus : une réponse arrivée pendant qu'on est ailleurs reste signalée.
  const modifieLe = fil?.modifieLe
  useEffect(() => {
    if (!modifieLe) return
    const marquer = (): void => {
      if (document.hasFocus()) marquerLu({ id: filId, modifieLe })
    }
    marquer()
    window.addEventListener('focus', marquer)
    return () => window.removeEventListener('focus', marquer)
  }, [filId, modifieLe])
  if (!fil) {
    return (
      <EtatVide
        className="flex-1"
        icone={MessageSquareOff}
        titre="Ce fil n'existe plus."
        description="Il a été supprimé, ou son projet a été retiré de l'application."
        action={
          <Button variant="outline" asChild>
            <Link to="/">Retour à l&apos;accueil</Link>
          </Button>
        }
      />
    )
  }

  const agent = agentDuFil(equipe, fil)
  const etat = etatDe(etats, agent?.id)
  const liste = messages[filId]
  const file = files[filId]
  const alerte = alerteDuFil(filId, alertesBoucle, missions)
  const enCours = tourEnCours(liste ?? [], etat, filId)
  // Confiées depuis ce fil et pas finies : « Arrêter » les arrête avec le tour.
  const missionsEnCours = missions.filter(
    (mission) => mission.filOrigineId === filId && mission.etat === 'en_cours'
  ).length

  return (
    <div className="flex h-full min-h-0 flex-col">
      {alerte && <BandeauBoucle filId={filId} alerte={alerte} messages={liste} />}
      {/* Remontés à chaque fil : défilement, brouillon et erreur sont ceux du fil ouvert. */}
      <Fragment key={filId}>
        <FilMessages
          messages={liste}
          erreur={erreursMessages[filId]}
          agent={agent}
          etatDansLeFil={occupeDansLeFil(etat, filId) ? etat : null}
          cible={parametres.get('message')}
        />
        {file && <MessagesEnAttente filId={filId} file={file} tourEnCours={enCours} />}
        <Saisie
          filId={filId}
          salon={fil.type === 'salon'}
          nomAgent={agent?.nom ?? "l'agent"}
          tourEnCours={enCours}
          missionsEnCours={missionsEnCours}
          contexte={fil.contexte}
          agent={agent}
        />
      </Fragment>
    </div>
  )
}
