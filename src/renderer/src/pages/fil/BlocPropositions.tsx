import { useState } from 'react'
import { CalendarClock, Database, FolderPlus, Play, Server, type LucideIcon } from 'lucide-react'
import type { EtatProposition, Proposition } from '@shared/contrat'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { ModaleAutomatisation } from '@renderer/pages/automatisations/ModaleAutomatisation'
import { phraseHoraire } from '@renderer/pages/automatisations/phrases'
import { ModaleConnexion } from '@renderer/pages/connexions/ModaleConnexion'
import { ModaleServeur } from '@renderer/pages/serveurs/ModaleServeur'

const PRESENTATION: Record<Proposition['type'], { titre: string; icone: LucideIcon }> = {
  projet: { titre: 'Projet à importer', icone: FolderPlus },
  lancement: { titre: 'Commandes du bouton Run', icone: Play },
  connexion: { titre: 'Connexion à une base', icone: Database },
  serveur: { titre: 'Serveur', icone: Server },
  automatisation: { titre: 'Automatisation', icone: CalendarClock }
}

/** Ce qu'un agent a préparé dans son message : l'utilisateur le lit, le complète et l'enregistre. */
export function BlocPropositions({
  filId,
  messageId,
  propositions
}: {
  filId: string
  messageId: string
  propositions: Proposition[]
}): React.JSX.Element {
  return (
    <div className="mt-3 flex flex-col gap-3">
      {propositions.map((proposition) => (
        <CarteProposition
          key={proposition.id}
          proposition={proposition}
          onClasser={(etat) =>
            window.bureau.fils.classerProposition(filId, messageId, proposition.id, etat)
          }
        />
      ))}
    </div>
  )
}

function CarteProposition({
  proposition,
  onClasser
}: {
  proposition: Proposition
  onClasser(etat: Exclude<EtatProposition, 'a_valider'>): Promise<void>
}): React.JSX.Element {
  const { actions } = useMoteur()
  const [formulaire, setFormulaire] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const { titre, icone: Icone } = PRESENTATION[proposition.type]
  const aValider = proposition.etat === 'a_valider'
  const fermer = (): void => setFormulaire(false)

  async function agir(action: () => Promise<unknown>): Promise<void> {
    setEnCours(true)
    setErreur(null)
    try {
      await action()
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnCours(false)
    }
  }

  const enregistree = (): void => {
    fermer()
    void agir(() => onClasser('enregistree'))
  }

  function valider(): void {
    switch (proposition.type) {
      case 'projet':
        return void agir(async () => {
          await actions.importerProjet(proposition.chemin)
          await onClasser('enregistree')
        })
      case 'lancement':
        return void agir(async () => {
          await window.bureau.lancement.choisir(proposition.projetId, proposition.commandes)
          await onClasser('enregistree')
        })
      case 'connexion':
      case 'serveur':
      case 'automatisation':
        return setFormulaire(true)
    }
  }

  return (
    <section
      aria-label={`Proposition : ${titre}`}
      className="overflow-hidden rounded-lg border border-bordure bg-surface"
    >
      <header className="flex items-center gap-2 border-b border-bordure-ligne bg-fond-page px-4 py-2">
        <Icone aria-hidden="true" className="size-4 shrink-0 text-texte-doux" strokeWidth={1.75} />
        <h3 className="min-w-0 flex-1 truncate text-libelle font-medium text-texte">{titre}</h3>
        {proposition.etat === 'enregistree' && (
          <PastilleStatut ton="succes">Enregistré</PastilleStatut>
        )}
        {proposition.etat === 'ecartee' && <PastilleStatut ton="neutre">Écarté</PastilleStatut>}
      </header>

      <div className="px-4 py-3">
        <Contenu proposition={proposition} />
      </div>

      {aValider && (
        <footer className="flex items-center justify-end gap-2 border-t border-bordure-ligne px-4 py-3">
          <div className="min-w-0 flex-1">{erreur && <MessageErreur>{erreur}</MessageErreur>}</div>
          <Button
            size="sm"
            variant="ghost"
            disabled={enCours}
            onClick={() => void agir(() => onClasser('ecartee'))}
          >
            Écarter
          </Button>
          <Button size="sm" variant="outline" disabled={enCours} onClick={valider}>
            {LIBELLE_ACTION[proposition.type]}
          </Button>
        </footer>
      )}

      {proposition.type === 'connexion' && (
        <ModaleConnexion
          ouverte={formulaire}
          connexion={null}
          amorce={proposition.champs}
          onEnregistree={enregistree}
          onFermer={fermer}
        />
      )}
      {proposition.type === 'serveur' && (
        <ModaleServeur
          ouverte={formulaire}
          serveur={null}
          amorce={proposition.champs}
          onEnregistre={enregistree}
          onFermer={fermer}
        />
      )}
      {proposition.type === 'automatisation' && (
        <ModaleAutomatisation
          ouverte={formulaire}
          automatisation={null}
          amorce={proposition.champs}
          onEnregistree={enregistree}
          onFermer={fermer}
        />
      )}
    </section>
  )
}

const LIBELLE_ACTION: Record<Proposition['type'], string> = {
  projet: 'Importer',
  lancement: 'Garder ces commandes',
  connexion: 'Compléter et enregistrer',
  serveur: 'Compléter et enregistrer',
  automatisation: 'Relire et enregistrer'
}

function Contenu({ proposition }: { proposition: Proposition }): React.JSX.Element {
  const { equipe, projets } = useMoteur()
  switch (proposition.type) {
    case 'projet':
      return <Champs champs={[['Dossier', proposition.chemin, true]]} />
    case 'lancement':
      return (
        <>
          {/* En pleine largeur et en entier : c'est la commande qui se valide, pas son nom. */}
          <dl className="flex flex-col gap-2 text-libelle">
            {proposition.commandes.map(({ nom, dossier, commande }) => (
              <div key={nom}>
                <dt className="text-texte-doux [overflow-wrap:anywhere]">
                  {dossier ? `${nom}, dans ${dossier}` : nom}
                </dt>
                <dd className="font-mono text-code whitespace-pre-wrap text-texte select-text [overflow-wrap:anywhere]">
                  {commande}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-petite text-texte-doux">
            Elles remplacent celles du projet. Rien ne se lance avant votre clic sur Run.
          </p>
        </>
      )
    case 'connexion': {
      const { nom, serveur, base, utilisateur } = proposition.champs
      return (
        <Champs
          champs={[
            ['Nom', nom],
            ['Serveur', serveur, true],
            ['Base', base ?? '', true],
            ['Utilisateur', utilisateur]
          ]}
        />
      )
    }
    case 'serveur': {
      const { nom, hote, port, utilisateurs } = proposition.champs
      return (
        <Champs
          champs={[
            ['Nom', nom],
            ['Adresse', port === 22 ? hote : `${hote}, port ${port}`, true],
            ['Comptes', utilisateurs.join(', ')]
          ]}
        />
      )
    }
    case 'automatisation': {
      const { nom, projetId, agentId, horaire, consigne } = proposition.champs
      return (
        <Champs
          champs={[
            ['Nom', nom],
            ['Projet', projets.find(({ id }) => id === projetId)?.nom ?? 'Projet retiré'],
            ['Agent', agentParId(equipe, agentId)?.nom ?? 'Agent retiré'],
            ['Horaire', phraseHoraire(horaire)],
            ['Demande', consigne]
          ]}
        />
      )
    }
  }
}

/** Nom, valeur, et vrai pour une valeur technique. Une valeur vide reste à compléter. */
type Champ = [nom: string, valeur: string, technique?: boolean]

function Champs({ champs }: { champs: Champ[] }): React.JSX.Element {
  return (
    <dl className="grid grid-cols-[minmax(80px,auto)_minmax(0,1fr)] gap-x-4 gap-y-1 text-libelle">
      {champs.map(([nom, valeur, technique]) => (
        <div key={nom} className="contents">
          <dt className="text-texte-doux">{nom}</dt>
          <dd className="max-h-40 overflow-y-auto whitespace-pre-wrap text-texte select-text [overflow-wrap:anywhere]">
            {valeur === '' ? (
              <span className="text-texte-pale">À compléter</span>
            ) : technique ? (
              <span className="font-mono text-code">{valeur}</span>
            ) : (
              valeur
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
