import { useId, useState, type FormEvent } from 'react'
import { CircleAlert } from 'lucide-react'
import {
  AGENT_TRANSVERSE_ID,
  AUTOMATISATION_INTERVALLE_MAX,
  AUTOMATISATION_INTERVALLE_MIN,
  AUTOMATISATION_NOM_MAX,
  PROJET_TRANSVERSE_ID,
  type Automatisation,
  type ContenuProposition,
  type HoraireAutomatisation
} from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { AideChamp, Checkbox, Input, Label, Textarea } from '@renderer/components/ui/champs'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { JOURS_SEMAINE } from './phrases'

type AmorceAutomatisation = Extract<ContenuProposition, { type: 'automatisation' }>['champs']

interface ProprietesModaleAutomatisation {
  ouverte: boolean
  /** L'automatisation à modifier ; `null` pour en créer une. */
  automatisation: Automatisation | null
  /** Ce qu'un agent a préparé pour une nouvelle automatisation. */
  amorce?: AmorceAutomatisation
  /** Enregistrée ; sans lui, la modale se ferme. */
  onEnregistree?(): void
  onFermer(): void
}

export function ModaleAutomatisation({
  ouverte,
  automatisation,
  amorce,
  onEnregistree,
  onFermer
}: ProprietesModaleAutomatisation): React.JSX.Element {
  return (
    <Dialog open={ouverte} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent className="flex flex-col sm:max-w-[640px]">
        <Formulaire
          key={automatisation?.id ?? 'nouvelle'}
          automatisation={automatisation}
          amorce={amorce}
          onEnregistree={onEnregistree ?? onFermer}
        />
      </DialogContent>
    </Dialog>
  )
}

type TypeHoraire = HoraireAutomatisation['type']

const LIBELLES_HORAIRE: Record<TypeHoraire, string> = {
  jours_ouvres: 'Du lundi au vendredi',
  quotidien: 'Chaque jour',
  jours: 'Certains jours de la semaine',
  intervalle: 'Toutes les N heures'
}
const TYPES_HORAIRE: TypeHoraire[] = ['jours_ouvres', 'quotidien', 'jours', 'intervalle']

/** Ce que le formulaire garde de l'horaire : changer de type ne fait rien perdre de la saisie. */
interface ChampsHoraire {
  type: TypeHoraire
  heure: string
  jours: number[]
  heures: string
}

function champsDe(horaire: HoraireAutomatisation | undefined): ChampsHoraire {
  const champs: ChampsHoraire = { type: 'jours_ouvres', heure: '08:00', jours: [1], heures: '4' }
  if (!horaire) return champs
  if (horaire.type === 'intervalle') {
    return { ...champs, type: 'intervalle', heures: String(horaire.heures) }
  }
  return { ...champs, ...horaire }
}

function horaireDe({ type, heure, jours, heures }: ChampsHoraire): HoraireAutomatisation {
  switch (type) {
    case 'intervalle':
      return { type, heures: Number(heures) }
    case 'jours':
      return { type, jours, heure }
    default:
      return { type, heure }
  }
}

function Formulaire({
  automatisation,
  amorce,
  onEnregistree
}: {
  automatisation: Automatisation | null
  amorce: AmorceAutomatisation | undefined
  onEnregistree(): void
}): React.JSX.Element {
  const { equipe, projets } = useMoteur()
  const agentTransverse = agentParId(equipe, AGENT_TRANSVERSE_ID)
  const agentsDeProjet = equipe.filter((agent) => agent.id !== AGENT_TRANSVERSE_ID)
  const depart = automatisation ?? amorce
  const [champs, setChamps] = useState({
    nom: depart?.nom ?? '',
    projetId: depart?.projetId ?? projets[0]?.id ?? '',
    agentId: depart?.agentId ?? agentsDeProjet.find((agent) => agent.estChef)?.id ?? '',
    consigne: depart?.consigne ?? '',
    peutModifier: automatisation?.peutModifier ?? false,
    accesWeb: automatisation?.accesWeb ?? false
  })
  const [horaire, setHoraire] = useState(() => champsDe(depart?.horaire))
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const id = useId()

  const transverse = champs.projetId === PROJET_TRANSVERSE_ID
  const agentId = transverse ? AGENT_TRANSVERSE_ID : champs.agentId
  const agentLecteur = agentParId(equipe, agentId)?.lectureSeule === true
  const peutModifier = champs.peutModifier && !transverse && !agentLecteur

  const changer = (changement: Partial<typeof champs>): void =>
    setChamps((avant) => ({ ...avant, ...changement }))
  const changerHoraire = (changement: Partial<ChampsHoraire>): void =>
    setHoraire((avant) => ({ ...avant, ...changement }))

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    setEnCours(true)
    setErreur(null)
    try {
      await window.bureau.automatisations.enregistrer({
        ...champs,
        ...(automatisation ? { id: automatisation.id } : {}),
        agentId,
        peutModifier,
        horaire: horaireDe(horaire)
      })
      onEnregistree()
    } catch (e) {
      setErreur(messageErreur(e))
      setEnCours(false)
    }
  }

  function aideDesDroits(): string {
    if (transverse) return 'Sur tous les projets, un passage ne fait que lire.'
    if (agentLecteur)
      return 'La fiche de cet agent est en lecture seule : il ne modifie jamais rien.'
    if (peutModifier) {
      return "L'agent a ses outils habituels, sans vous devant l'écran. Une commande sur un serveur attend toujours votre accord."
    }
    return "Décoché, l'agent lit le projet sans rien modifier ni lancer, ni lire de base. Son fil garde cette limite, même quand vous y répondez."
  }

  return (
    <form
      onSubmit={enregistrer}
      className="flex min-h-0 flex-col gap-6"
      aria-describedby={erreur ? `${id}-erreur` : undefined}
    >
      <DialogHeader>
        <DialogTitle>
          {automatisation ? `Modifier « ${automatisation.nom} »` : 'Nouvelle automatisation'}
        </DialogTitle>
        <DialogDescription>
          Chaque passage s&apos;ajoute au même fil et consomme votre abonnement Claude, comme un
          message que vous enverriez.
        </DialogDescription>
      </DialogHeader>

      <div className="cascade-champs -mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto px-1 py-0.5">
        <div className="space-y-2">
          <Label htmlFor={`${id}-nom`}>Nom</Label>
          <Input
            id={`${id}-nom`}
            value={champs.nom}
            onChange={(e) => changer({ nom: e.target.value })}
            aria-required
            maxLength={AUTOMATISATION_NOM_MAX}
            autoComplete="off"
            placeholder="Point du matin"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor={`${id}-projet`}>Projet</Label>
            <Select
              value={champs.projetId}
              onValueChange={(projetId) => changer({ projetId })}
              disabled={projets.length === 0 && !agentTransverse}
            >
              <SelectTrigger id={`${id}-projet`} className="h-9">
                <SelectValue placeholder="Choisir un projet" />
              </SelectTrigger>
              <SelectContent>
                {agentTransverse && (
                  <SelectItem value={PROJET_TRANSVERSE_ID}>Tous les projets</SelectItem>
                )}
                {projets.map((projet) => (
                  <SelectItem key={projet.id} value={projet.id}>
                    {projet.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {projets.length === 0 && (
              <AideChamp>
                Importez un projet depuis la colonne de gauche pour le choisir ici.
              </AideChamp>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-agent`}>Agent</Label>
            <Select
              value={agentId}
              onValueChange={(choisi) => changer({ agentId: choisi })}
              disabled={transverse}
            >
              <SelectTrigger id={`${id}-agent`} className="h-9">
                <SelectValue placeholder="Choisir un agent" />
              </SelectTrigger>
              <SelectContent>
                {(transverse && agentTransverse ? [agentTransverse] : agentsDeProjet).map(
                  (agent) => (
                    <SelectItem key={agent.id} value={agent.id}>
                      {agent.nom}, {agent.role}
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${id}-consigne`}>Demande</Label>
          <Textarea
            id={`${id}-consigne`}
            value={champs.consigne}
            onChange={(e) => changer({ consigne: e.target.value })}
            aria-required
            placeholder="Fais le point sur le projet : ce qui a changé depuis hier, ce qui reste ouvert, ce que je dois décider."
            aria-describedby={`${id}-aide-consigne`}
          />
          <AideChamp id={`${id}-aide-consigne`}>
            Envoyée telle quelle. L&apos;agent ne se souvient pas des passages précédents.
          </AideChamp>
        </div>

        <fieldset className="space-y-3 rounded-lg bg-fond-page px-4 py-3">
          <legend className="sr-only">Horaire</legend>
          <div className="grid grid-cols-[1fr_140px] gap-4">
            <div className="space-y-2">
              <Label htmlFor={`${id}-horaire`}>Horaire</Label>
              <Select
                value={horaire.type}
                onValueChange={(type) => {
                  const choisi = TYPES_HORAIRE.find((candidat) => candidat === type)
                  if (choisi) changerHoraire({ type: choisi })
                }}
              >
                <SelectTrigger id={`${id}-horaire`} className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPES_HORAIRE.map((type) => (
                    <SelectItem key={type} value={type}>
                      {LIBELLES_HORAIRE[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {horaire.type === 'intervalle' ? (
              <div className="space-y-2">
                <Label htmlFor={`${id}-heures`}>Heures</Label>
                <Input
                  id={`${id}-heures`}
                  type="number"
                  min={AUTOMATISATION_INTERVALLE_MIN}
                  max={AUTOMATISATION_INTERVALLE_MAX}
                  step={1}
                  value={horaire.heures}
                  onChange={(e) => changerHoraire({ heures: e.target.value })}
                  aria-required
                  aria-describedby={`${id}-aide-horaire`}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor={`${id}-heure`}>Heure</Label>
                <Input
                  id={`${id}-heure`}
                  type="time"
                  value={horaire.heure}
                  onChange={(e) => changerHoraire({ heure: e.target.value })}
                  aria-required
                  aria-describedby={`${id}-aide-horaire`}
                />
              </div>
            )}
          </div>
          {horaire.type === 'jours' && (
            <div role="group" aria-label="Jours de la semaine" className="flex flex-wrap gap-2">
              {JOURS_SEMAINE.map(({ numero, nom }) => {
                const choisi = horaire.jours.includes(numero)
                return (
                  <button
                    key={numero}
                    type="button"
                    aria-pressed={choisi}
                    onClick={() =>
                      changerHoraire({
                        jours: choisi
                          ? horaire.jours.filter((jour) => jour !== numero)
                          : [...horaire.jours, numero]
                      })
                    }
                    className={cn(
                      'h-8 rounded-md border px-3 text-libelle transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert',
                      choisi
                        ? 'border-vert bg-vert text-sur-vert'
                        : 'border-bordure bg-surface text-texte hover:border-bordure-forte'
                    )}
                  >
                    {nom}
                  </button>
                )
              })}
            </div>
          )}
          <AideChamp id={`${id}-aide-horaire`}>
            {horaire.type === 'intervalle' &&
              "Une heure au moins, comptée depuis l'enregistrement. "}
            L&apos;application doit être ouverte à ce moment : sinon le passage est noté manqué,
            sans rattrapage.
          </AideChamp>
        </fieldset>

        <div className="flex items-start gap-3">
          <Checkbox
            id={`${id}-droits`}
            className="mt-0.5"
            checked={peutModifier}
            disabled={transverse || agentLecteur}
            onCheckedChange={(valeur) => changer({ peutModifier: valeur === true })}
            aria-describedby={`${id}-aide-droits`}
          />
          <div className="space-y-1">
            <Label htmlFor={`${id}-droits`}>Peut modifier des fichiers</Label>
            <AideChamp id={`${id}-aide-droits`}>{aideDesDroits()}</AideChamp>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${id}-web`}
            className="mt-0.5"
            checked={(champs.accesWeb || peutModifier) && !transverse}
            disabled={transverse || peutModifier}
            onCheckedChange={(valeur) => changer({ accesWeb: valeur === true })}
            aria-describedby={`${id}-aide-web`}
          />
          <div className="space-y-1">
            <Label htmlFor={`${id}-web`}>Peut aller sur le web</Label>
            <AideChamp id={`${id}-aide-web`}>
              À cocher pour une veille ou une recherche. Sans vous devant l&apos;écran, une page
              piégée pourrait pousser l&apos;agent à envoyer ailleurs ce qu&apos;il lit du projet.
            </AideChamp>
          </div>
        </div>
      </div>

      {erreur && (
        <p
          id={`${id}-erreur`}
          role="alert"
          className="fondu flex items-start gap-2 text-libelle text-danger-texte"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          {erreur}
        </p>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Annuler
          </Button>
        </DialogClose>
        <Button type="submit" disabled={enCours}>
          {enCours ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </form>
  )
}
