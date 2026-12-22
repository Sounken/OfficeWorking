import { useId, useState, type CSSProperties, type FormEvent } from 'react'
import { CircleAlert, Crown } from 'lucide-react'
import { EFFORT_PAR_DEFAUT, TEINTES_AGENT, type Agent, type TeinteAgent } from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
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
import { RadioGroup, RadioGroupOption } from '@renderer/components/ui/radio-group'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'
import { identifiantNouvelAgent } from './creation'
import { LIBELLES_TEINTE } from './libelles'

interface ProprietesModaleFicheAgent {
  ouverte: boolean
  /** L'agent à modifier ; `null` pour en créer un. */
  agent: Agent | null
  onFermer(): void
}

/** Création ou modification de la fiche d'un agent. Le modèle et l'effort se règlent dans la
 *  ligne de l'agent : un nouvel agent part sur Opus 5.6 à l'effort par défaut. */
export function ModaleFicheAgent({
  ouverte,
  agent,
  onFermer
}: ProprietesModaleFicheAgent): React.JSX.Element {
  return (
    <Dialog open={ouverte} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent className="flex flex-col sm:max-w-[960px]">
        {/* Remontée à chaque fiche : la saisie repart de l'agent ouvert. */}
        <ContenuFiche key={agent?.id ?? 'nouvel-agent'} agent={agent} onFermer={onFermer} />
      </DialogContent>
    </Dialog>
  )
}

/** Ce que la modale modifie ; le reste de la fiche est repris de l'agent tel qu'il est à
 *  l'enregistrement, pour ne pas défaire un réglage fait entre-temps. */
type Saisie = Pick<Agent, 'nom' | 'role' | 'description' | 'consignes' | 'teinte' | 'lectureSeule'>

const CHAMPS_SAISIS: (keyof Saisie)[] = [
  'nom',
  'role',
  'description',
  'consignes',
  'teinte',
  'lectureSeule'
]

/** Teinte la moins portée de l'équipe, pour qu'un nouvel agent se distingue d'emblée. */
function teinteLibre(equipe: Agent[]): TeinteAgent {
  const portees = (teinte: TeinteAgent): number =>
    equipe.filter((membre) => membre.teinte === teinte).length
  return [...TEINTES_AGENT].sort((a, b) => portees(a) - portees(b))[0]
}

function ContenuFiche({
  agent,
  onFermer
}: {
  agent: Agent | null
  onFermer(): void
}): React.JSX.Element {
  const { equipe, actions } = useMoteur()
  const creation = agent === null
  // Champ par champ, et non l'agent entier : la saisie ne doit pas emporter un modèle ou un
  // effort qui écraserait, à l'enregistrement, un réglage fait pendant que la fiche était ouverte.
  const [saisie, setSaisie] = useState<Saisie>(() =>
    agent
      ? {
          nom: agent.nom,
          role: agent.role,
          description: agent.description,
          consignes: agent.consignes,
          teinte: agent.teinte,
          lectureSeule: agent.lectureSeule
        }
      : {
          nom: '',
          role: '',
          description: '',
          consignes: '',
          teinte: teinteLibre(equipe),
          lectureSeule: false
        }
  )
  // Un nom par ligne ou séparés par des virgules ; la fiche garde la liste, pas ce texte.
  const [skillsSaisies, setSkillsSaisies] = useState(() => agent?.skills.join('\n') ?? '')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const ids = {
    prenom: useId(),
    aidePrenom: useId(),
    role: useId(),
    description: useId(),
    libelleTeinte: useId(),
    skills: useId(),
    aideSkills: useId(),
    lectureSeule: useId(),
    aideLectureSeule: useId(),
    consignes: useId(),
    aideConsignes: useId(),
    erreur: useId()
  }

  const skills = skillsSaisies
    .split(/[\n,]/)
    .map((nom) => nom.trim())
    .filter((nom) => nom !== '')
  const modifiee =
    creation ||
    CHAMPS_SAISIS.some((cle) => saisie[cle] !== agent[cle]) ||
    skills.join('\n') !== agent.skills.join('\n')
  const apercu = { nom: saisie.nom.trim() || '?', teinte: saisie.teinte }

  function changer<C extends keyof Saisie>(cle: C, valeur: Saisie[C]): void {
    setSaisie((avant) => ({ ...avant, [cle]: valeur }))
  }

  function ficheAEnregistrer(): Agent | null {
    if (!creation) {
      const actuel = equipe.find((membre) => membre.id === agent.id) ?? agent
      return { ...actuel, ...saisie, nom: actuel.nom, skills }
    }
    const nouveau = identifiantNouvelAgent(saisie.nom, equipe)
    if (nouveau.erreur !== null) {
      setErreur(nouveau.erreur)
      return null
    }
    return {
      ...saisie,
      id: nouveau.id,
      modele: 'claude-opus-5-6',
      effort: EFFORT_PAR_DEFAUT,
      estChef: false,
      connaissances: [],
      skills
    }
  }

  async function enregistrer(evenement: FormEvent): Promise<void> {
    evenement.preventDefault()
    const fiche = ficheAEnregistrer()
    if (!fiche) return
    setEnCours(true)
    setErreur(null)
    try {
      await actions.enregistrerAgent(fiche)
      onFermer()
    } catch (e) {
      setErreur(messageErreur(e))
      setEnCours(false)
    }
  }

  return (
    <form
      onSubmit={enregistrer}
      className="flex min-h-0 flex-col gap-5"
      aria-describedby={erreur ? ids.erreur : undefined}
    >
      <DialogHeader>
        <DialogTitle>{creation ? 'Nouvel agent' : `Fiche de ${agent.nom}`}</DialogTitle>
        <DialogDescription>
          {creation
            ? "Son rôle, quand faire appel à lui, et ses consignes : il n'a pas de mémoire, tout ce qu'il doit savoir de sa manière de travailler est ici."
            : 'Les consignes valent pour toutes ses séances à venir.'}
        </DialogDescription>
      </DialogHeader>

      <div className="cascade-champs -mx-1 grid min-h-0 grid-cols-[300px_minmax(0,1fr)] gap-6 overflow-y-auto px-1 py-0.5">
        <div className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <Label htmlFor={ids.prenom}>Prénom</Label>
            <div className="flex items-center gap-2.5">
              <AvatarAgent agent={apercu} taille={36} />
              {/* En lecture seule plutôt que désactivé : le prénom reste sélectionnable. */}
              <Input
                id={ids.prenom}
                value={saisie.nom}
                onChange={(e) => changer('nom', e.target.value)}
                aria-required
                readOnly={!creation}
                autoComplete="off"
                spellCheck={false}
                aria-describedby={ids.aidePrenom}
                className="read-only:bg-fond-page read-only:text-texte-doux read-only:hover:border-bordure"
              />
            </div>
            <AideChamp id={ids.aidePrenom}>
              {creation
                ? 'Sans espace : on l’interpelle avec @Prénom. Il ne change plus ensuite.'
                : `On l’interpelle avec @${agent.nom}. Le prénom ne change pas après la création.`}
            </AideChamp>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={ids.role}>Rôle</Label>
            <Input
              id={ids.role}
              value={saisie.role}
              onChange={(e) => changer('role', e.target.value)}
              aria-required
              placeholder="Développeuse React"
              autoFocus={!creation}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={ids.description}>Quand faire appel à lui</Label>
            <Textarea
              id={ids.description}
              value={saisie.description}
              onChange={(e) => changer('description', e.target.value)}
              aria-required
              rows={3}
              className="min-h-0"
              placeholder="Écrit et relit les écrans React. À appeler pour toute interface."
            />
          </div>

          <div className="space-y-2">
            <p id={ids.libelleTeinte} className="text-libelle font-medium text-texte">
              Teinte
            </p>
            <RadioGroup
              value={saisie.teinte}
              onValueChange={(valeur: string) =>
                changer('teinte', TEINTES_AGENT.find((t) => t === valeur) ?? saisie.teinte)
              }
              className="flex flex-wrap gap-2.5"
              aria-labelledby={ids.libelleTeinte}
            >
              {TEINTES_AGENT.map((teinte) => (
                <RadioGroupOption
                  key={teinte}
                  value={teinte}
                  aria-label={LIBELLES_TEINTE[teinte]}
                  title={LIBELLES_TEINTE[teinte]}
                  className="inline-flex size-7 items-center justify-center rounded-md data-[state=checked]:shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--teinte)]"
                  style={
                    {
                      backgroundColor: COULEURS_TEINTE[teinte].fond,
                      '--teinte': COULEURS_TEINTE[teinte].point
                    } as CSSProperties
                  }
                >
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: COULEURS_TEINTE[teinte].point }}
                  />
                </RadioGroupOption>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={ids.skills}>Skills</Label>
            <Textarea
              id={ids.skills}
              value={skillsSaisies}
              onChange={(e) => setSkillsSaisies(e.target.value)}
              aria-describedby={ids.aideSkills}
              readOnly={agent?.estChef}
              rows={6}
              spellCheck={false}
              className="min-h-0 font-mono text-code read-only:bg-fond-page read-only:text-texte-doux"
              placeholder={'CSTH-revue-code\nanthropic-skills:docx'}
            />
            <AideChamp id={ids.aideSkills}>
              {agent?.estChef
                ? 'Le chef d’équipe a toutes les skills du poste.'
                : 'Un nom par ligne (ou séparés par des virgules), « plugin:nom » pour celles d’un plugin. Sans nom, aucune skill.'}
            </AideChamp>
          </div>

          <div className="flex items-start gap-2.5">
            <Checkbox
              id={ids.lectureSeule}
              checked={saisie.lectureSeule}
              onCheckedChange={(valeur) => changer('lectureSeule', valeur === true)}
              aria-describedby={ids.aideLectureSeule}
              className="mt-px"
            />
            <div className="space-y-0.5">
              <Label htmlFor={ids.lectureSeule}>Lecture seule</Label>
              <AideChamp id={ids.aideLectureSeule}>
                Il lit, cherche sur le web et se sert des outils de l’application, sans modifier
                aucun fichier ni lancer de commande.
              </AideChamp>
            </div>
          </div>

          {agent?.estChef && (
            <p className="flex items-start gap-2 text-petite text-texte-doux">
              <Crown
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-texte-pale"
                strokeWidth={1.75}
              />
              Chef d&apos;équipe : il modère les salons et confie les missions. Il ne se destitue
              pas et ne se supprime pas.
            </p>
          )}
        </div>

        <div className="flex min-h-0 flex-col gap-1.5">
          <Label htmlFor={ids.consignes}>Consignes</Label>
          <Textarea
            id={ids.consignes}
            value={saisie.consignes}
            onChange={(e) => changer('consignes', e.target.value)}
            aria-describedby={ids.aideConsignes}
            placeholder={
              '# Fonctionnement\n\nTu es …, développeuse React. Tu …\n\n# Manière de réagir\n\n- …'
            }
            className="min-h-[440px] flex-1 font-mono text-code leading-relaxed"
          />
          <AideChamp id={ids.aideConsignes}>
            En Markdown : son fonctionnement et sa manière de réagir. Il les relit à chaque séance.
          </AideChamp>
        </div>
      </div>

      {erreur && (
        <p
          id={ids.erreur}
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
        <Button type="submit" disabled={!modifiee || enCours}>
          {enCours ? 'Enregistrement…' : creation ? "Ajouter à l'équipe" : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </form>
  )
}
