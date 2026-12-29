import { useId, useState, type CSSProperties, type FormEvent } from 'react'
import { PanelRightClose, type LucideIcon } from 'lucide-react'
import {
  NOM_ESPACE_MAX,
  OUTILS_ESPACE,
  TEINTES_AGENT,
  type Espace,
  type OutilEspace,
  type TeinteAgent
} from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { Input, Label } from '@renderer/components/ui/champs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { RadioGroup, RadioGroupOption } from '@renderer/components/ui/radio-group'
import { messageErreur } from '@renderer/lib/erreurs'
import { LIBELLES_TEINTE } from '@renderer/pages/equipe/libelles'
import { OUTILS } from '@renderer/panneau/outils'

const RIEN = 'rien'
type Choix = OutilEspace | typeof RIEN
const CHOIX: Choix[] = [...OUTILS_ESPACE, RIEN]

/** Ce que propose chaque sorte d'espace, tant que l'utilisateur n'a rien écrit ni choisi. */
const MODELES: Record<Choix, { effet: string; nom: string; teinte: TeinteAgent }> = {
  page: { effet: "L'agent y affiche ses propositions", nom: 'Design', teinte: 'violet' },
  terminal: { effet: 'Le terminal et ce que lance Run', nom: 'Terminal', teinte: 'vert' },
  navigateur: { effet: "Le site, conduit par vous ou l'agent", nom: 'Site', teinte: 'bleu' },
  fichiers: { effet: 'Les fichiers du projet', nom: 'Fichiers', teinte: 'ambre' },
  changes: { effet: 'Le diff, le commit et la PR', nom: 'Relecture', teinte: 'turquoise' },
  rien: { effet: 'Le fil seul, sans rien ouvrir', nom: '', teinte: 'ardoise' }
}

const SANS_OUTIL: { libelle: string; icone: LucideIcon } = {
  libelle: 'Rien',
  icone: PanelRightClose
}

/** Crée un espace, ou modifie celui qu'on lui donne. */
export function ModaleEspace({
  projetId,
  espace,
  onEnregistre,
  onFermer
}: {
  projetId: string
  espace: Espace | null
  /** L'espace vient d'être enregistré ; la modale se ferme après. */
  onEnregistre?(espace: Espace): Promise<void>
  onFermer(): void
}): React.JSX.Element {
  const id = useId()
  const [choix, setChoix] = useState<Choix>(espace ? (espace.outil ?? RIEN) : 'page')
  // `null` : rien de saisi, la proposition de la sorte d'espace vaut.
  const [nomSaisi, setNomSaisi] = useState<string | null>(espace?.nom ?? null)
  const [teinteChoisie, setTeinteChoisie] = useState<TeinteAgent | null>(espace?.teinte ?? null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const nom = nomSaisi ?? MODELES[choix].nom
  const teinte = teinteChoisie ?? MODELES[choix].teinte

  async function enregistrer(evenement: FormEvent): Promise<void> {
    evenement.preventDefault()
    setEnCours(true)
    setErreur(null)
    try {
      const enregistre = await window.bureau.espaces.enregistrer({
        ...(espace ? { id: espace.id } : {}),
        projetId,
        nom,
        teinte,
        outil: choix === RIEN ? null : choix
      })
      await onEnregistre?.(enregistre)
      onFermer()
    } catch (e) {
      setErreur(messageErreur(e))
      setEnCours(false)
    }
  }

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && onFermer()}>
      <DialogContent className="max-w-xl">
        <form onSubmit={(evenement) => void enregistrer(evenement)}>
          <DialogHeader>
            <DialogTitle>{espace ? "Modifier l'espace" : 'Nouvel espace'}</DialogTitle>
            <DialogDescription>
              Un espace regroupe des fils du projet sous une couleur, et ouvre leur panneau sur le
              bon outil.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-4">
            <div className="space-y-1.5">
              <p id={`${id}-outil`} className="text-libelle font-medium text-texte">
                À droite du fil
              </p>
              <RadioGroup
                value={choix}
                onValueChange={(valeur: string) =>
                  setChoix(OUTILS_ESPACE.find((outil) => outil === valeur) ?? RIEN)
                }
                aria-labelledby={`${id}-outil`}
                className="grid-cols-3"
              >
                {CHOIX.map((option) => {
                  const { libelle, icone: Icone } = option === RIEN ? SANS_OUTIL : OUTILS[option]
                  return (
                    <RadioGroupOption
                      key={option}
                      value={option}
                      className="flex flex-col items-start gap-1 rounded-md border border-bordure p-3 text-left hover:bg-fond-survol data-[state=checked]:border-vert data-[state=checked]:bg-vert-voile"
                    >
                      <span className="flex items-center gap-2 text-libelle font-medium text-texte">
                        <Icone aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        {libelle}
                      </span>
                      <span className="text-petite text-texte-doux">{MODELES[option].effet}</span>
                    </RadioGroupOption>
                  )
                })}
              </RadioGroup>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-nom`}>Nom</Label>
              <Input
                id={`${id}-nom`}
                value={nom}
                maxLength={NOM_ESPACE_MAX}
                onChange={(evenement) => setNomSaisi(evenement.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <p id={`${id}-couleur`} className="text-libelle font-medium text-texte">
                Couleur
              </p>
              <RadioGroup
                value={teinte}
                onValueChange={(valeur: string) =>
                  setTeinteChoisie(TEINTES_AGENT.find((connue) => connue === valeur) ?? teinte)
                }
                aria-labelledby={`${id}-couleur`}
                className="flex flex-wrap gap-2.5"
              >
                {TEINTES_AGENT.map((option) => (
                  <RadioGroupOption
                    key={option}
                    value={option}
                    aria-label={LIBELLES_TEINTE[option]}
                    title={LIBELLES_TEINTE[option]}
                    className="size-6 rounded-full data-[state=checked]:shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--teinte)]"
                    style={
                      {
                        backgroundColor: COULEURS_TEINTE[option].point,
                        '--teinte': COULEURS_TEINTE[option].point
                      } as CSSProperties
                    }
                  />
                ))}
              </RadioGroup>
            </div>
            {erreur && <MessageErreur>{erreur}</MessageErreur>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFermer}>
              Annuler
            </Button>
            <Button type="submit" disabled={enCours || nom.trim() === ''}>
              {espace ? 'Enregistrer' : "Créer l'espace"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
