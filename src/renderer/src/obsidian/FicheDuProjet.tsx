import { useEffect, useState } from 'react'
import {
  ArrowLeftRight,
  Database,
  ExternalLink,
  HeartPulse,
  Layers,
  NotebookText,
  Rocket,
  Server,
  type LucideIcon
} from 'lucide-react'
import { Link } from 'react-router'
import type {
  ElementFiche,
  FicheProjet,
  LectureFiche,
  Projet,
  RubriqueFiche
} from '@shared/contrat'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { PastilleStatut } from '@renderer/components/PastilleStatut'
import type { TonStatut } from '@renderer/components/statuts'
import { Button } from '@renderer/components/ui/button'
import { useFilDuChef } from '@renderer/coquille/useFilDuChef'
import { messageErreur } from '@renderer/lib/erreurs'

const RUBRIQUES: Record<RubriqueFiche['id'], { libelle: string; icone: LucideIcon }> = {
  serveurs: { libelle: 'Serveurs', icone: Server },
  bases: { libelle: 'Bases de données', icone: Database },
  deploiement: { libelle: 'Installé à', icone: Rocket },
  echanges: { libelle: 'Échange avec', icone: ArrowLeftRight },
  technologies: { libelle: 'Technologies', icone: Layers },
  donnees_sante: { libelle: 'Données de santé', icone: HeartPulse }
}

/** Les mêmes mots s'écrivent « en-cours » ou « a_confirmer » dans les en-têtes. */
function motsDe(valeur: string): string {
  const mots = valeur.replace(/[-_]+/g, ' ').replace(/^a (?=confirmer|classer)/, 'à ')
  return mots.charAt(0).toUpperCase() + mots.slice(1)
}

function tonDuStatut(statut: string): TonStatut {
  if (/^production$/i.test(statut)) return 'succes'
  return /^en[-_ ]cours$/i.test(statut) ? 'information' : 'neutre'
}

const FORMAT_JOUR = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' })

function jourDe(date: string): string {
  const instant = /^\d{4}-\d{2}-\d{2}/.test(date) ? Date.parse(date.slice(0, 10)) : NaN
  return Number.isNaN(instant) ? date : FORMAT_JOUR.format(instant)
}

type Lecture = { etat: 'chargement' } | { etat: 'erreur'; message: string } | LectureFiche

/** Ce que le coffre Obsidian dit d'un projet : où il est installé, sur quelles bases. Relu à chaque
 *  ouverture. `onQuitter` : l'utilisateur part vers un autre écran. */
export function FicheDuProjet({
  projet,
  onQuitter
}: {
  projet: Projet
  onQuitter(): void
}): React.JSX.Element {
  const [lecture, setLecture] = useState<Lecture>({ etat: 'chargement' })
  const [erreur, setErreur] = useState<string | null>(null)
  const ouvrirFilDuChef = useFilDuChef()

  useEffect(() => {
    let actif = true
    window.bureau.obsidian.fiche(projet.id).then(
      (lue) => actif && setLecture(lue),
      (e: unknown) => actif && setLecture({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [projet.id])

  async function ouvrir(note: string): Promise<void> {
    setErreur(null)
    try {
      await window.bureau.obsidian.ouvrir(note)
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  function demanderLaFiche(coffre: string): void {
    onQuitter()
    void ouvrirFilDuChef(projet.id, {
      amorce: `Crée la fiche de ce projet dans mon coffre Obsidian (« ${coffre} »), sur le modèle des autres fiches de projet : même dossier, même en-tête, mêmes rubriques. Mets « ${projet.chemin} » dans \`depots\`, et dans \`serveurs\` et \`bases_de_donnees\` ce que le code et sa configuration disent. Ne devine rien : ce que tu ne trouves pas reste « à confirmer ».`
    })
  }

  const contenu = ((): React.JSX.Element => {
    switch (lecture.etat) {
      case 'chargement':
        return <p className="text-libelle text-texte-doux">Lecture du coffre…</p>
      case 'erreur':
      case 'illisible':
        return <MessageErreur>{lecture.message}</MessageErreur>
      case 'sans_coffre':
        return (
          <>
            <p className="text-libelle text-texte-doux">
              Reliez votre coffre Obsidian pour lire ici le serveur et les bases du projet.
            </p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/reglages?categorie=obsidian" onClick={onQuitter}>
                <NotebookText strokeWidth={1.75} />
                Relier un coffre
              </Link>
            </Button>
          </>
        )
      case 'introuvable':
        return (
          <>
            <p className="text-libelle text-texte-doux">
              Aucune note du coffre ne cite le dossier de ce projet ni ne porte son nom.
              {lecture.illisibles.length > 0 &&
                ` Elle est peut-être dans une note dont l'en-tête est mal écrit : ${lecture.illisibles.join(', ')}.`}
            </p>
            <Button size="sm" variant="outline" onClick={() => demanderLaFiche(lecture.coffre)}>
              <NotebookText strokeWidth={1.75} />
              Faire créer la fiche
            </Button>
          </>
        )
      case 'trouvee':
        return <Fiche fiche={lecture.fiche} onOuvrir={(note) => void ouvrir(note)} />
    }
  })()

  return (
    <div className="flex min-w-0 flex-col items-start gap-3">
      {contenu}
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
    </div>
  )
}

function Fiche({
  fiche,
  onOuvrir
}: {
  fiche: FicheProjet
  onOuvrir(note: string): void
}): React.JSX.Element {
  return (
    <>
      <dl className="flex w-full flex-col gap-3">
        {fiche.rubriques.map(({ id, elements }) => {
          const { libelle, icone: Icone } = RUBRIQUES[id]
          return (
            <div key={id} className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2">
              <Icone
                aria-hidden="true"
                className="mt-0.5 size-4 text-texte-pale"
                strokeWidth={1.75}
              />
              <dt className="text-petite leading-5 text-texte-doux">{libelle}</dt>
              <dd className="col-start-2 min-w-0 text-libelle text-texte select-text [overflow-wrap:anywhere]">
                {elements.length === 0 ? (
                  <span className="text-texte-pale">Non renseigné</span>
                ) : id === 'technologies' ? (
                  elements.map(({ texte }) => texte).join(', ')
                ) : (
                  <ul className="flex flex-col gap-1">
                    {elements.map((element, rang) => (
                      <li key={rang}>
                        <Element element={element} onOuvrir={onOuvrir} />
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
          )
        })}
      </dl>
      <footer className="flex w-full items-center gap-2 border-t border-bordure-ligne pt-3">
        {fiche.statut && (
          <PastilleStatut ton={tonDuStatut(fiche.statut)}>{motsDe(fiche.statut)}</PastilleStatut>
        )}
        {fiche.majLe && (
          <span className="min-w-0 truncate text-petite text-texte-doux">
            Fiche du {jourDe(fiche.majLe)}
          </span>
        )}
        <Button
          size="xs"
          variant="ghost"
          className="ml-auto"
          onClick={() => onOuvrir(fiche.note)}
          title={fiche.note}
        >
          <ExternalLink strokeWidth={1.75} />
          Obsidian
        </Button>
      </footer>
    </>
  )
}

function Element({
  element: { texte, note, details },
  onOuvrir
}: {
  element: ElementFiche
  onOuvrir(note: string): void
}): React.JSX.Element {
  return (
    <>
      {note ? (
        <button
          type="button"
          onClick={() => onOuvrir(note)}
          title={`Ouvrir « ${texte} » dans Obsidian`}
          className="rounded-sm text-left font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
        >
          {texte}
        </button>
      ) : (
        texte
      )}
      {details.length > 0 && (
        <p className="text-petite leading-5 text-texte-doux">{details.join(' · ')}</p>
      )}
    </>
  )
}
