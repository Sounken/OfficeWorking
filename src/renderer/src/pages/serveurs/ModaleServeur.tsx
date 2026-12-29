import { useId, useState, type FormEvent } from 'react'
import { CircleAlert, Plus, Trash2 } from 'lucide-react'
import type { ContenuProposition, SaisieServeur, Serveur } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { AideChamp, Input, Label } from '@renderer/components/ui/champs'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { messageErreur } from '@renderer/lib/erreurs'

type AmorceServeur = Extract<ContenuProposition, { type: 'serveur' }>['champs']

interface ProprietesModaleServeur {
  ouverte: boolean
  /** Le serveur à modifier ; `null` pour en ajouter un. */
  serveur: Serveur | null
  /** Ce qu'un agent a préparé pour un nouveau serveur. */
  amorce?: AmorceServeur
  onEnregistre(serveur: Serveur): void
  onFermer(): void
}

/** Ajout ou modification d'un serveur joint par SSH. */
export function ModaleServeur({
  ouverte,
  serveur,
  amorce,
  onEnregistre,
  onFermer
}: ProprietesModaleServeur): React.JSX.Element {
  return (
    <Dialog open={ouverte} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent className="flex flex-col sm:max-w-[640px]">
        <ContenuServeur
          key={serveur?.id ?? 'nouveau-serveur'}
          serveur={serveur}
          amorce={amorce}
          onEnregistre={onEnregistre}
        />
      </DialogContent>
    </Dialog>
  )
}

const PORT_SSH = '22'

interface LigneCompte {
  /** Repère de la ligne dans l'écran, stable quand on en retire une autre. */
  cle: string
  /** Le compte déjà enregistré ; absent pour un nouveau. */
  id?: string
  utilisateur: string
}

function lignesDe(serveur: Serveur | null, utilisateurs: string[]): LigneCompte[] {
  if (serveur === null) {
    const noms = utilisateurs.length > 0 ? utilisateurs : ['']
    return noms.map((utilisateur) => ({ cle: crypto.randomUUID(), utilisateur }))
  }
  return serveur.comptes.map((compte) => ({ cle: compte.id, ...compte }))
}

/** Le nom du champ du mot de passe d'un compte, lu dans le formulaire au seul moment de l'envoi. */
const champMotDePasse = (cle: string): string => `motDePasse-${cle}`

function ContenuServeur({
  serveur,
  amorce,
  onEnregistre
}: {
  serveur: Serveur | null
  amorce: AmorceServeur | undefined
  onEnregistre(serveur: Serveur): void
}): React.JSX.Element {
  const [champs, setChamps] = useState({
    nom: (serveur ?? amorce)?.nom ?? '',
    hote: (serveur ?? amorce)?.hote ?? '',
    port: String((serveur ?? amorce)?.port ?? PORT_SSH)
  })
  const [comptes, setComptes] = useState(() => lignesDe(serveur, amorce?.utilisateurs ?? []))
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const id = useId()

  function changer(cle: keyof typeof champs, valeur: string): void {
    setChamps((avant) => ({ ...avant, [cle]: valeur }))
  }

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    // Un mot de passe n'entre jamais dans l'état React : il est lu dans son champ au moment de
    // l'envoi et ne va que dans l'appel au moteur.
    const formulaire = new FormData(evenement.currentTarget)
    const saisie: SaisieServeur = {
      ...champs,
      ...(serveur ? { id: serveur.id } : {}),
      port: Number(champs.port),
      comptes: comptes.map(({ cle, id: compteId, utilisateur }) => {
        const motDePasse = formulaire.get(champMotDePasse(cle))
        return {
          ...(compteId ? { id: compteId } : {}),
          utilisateur,
          motDePasse: typeof motDePasse === 'string' ? motDePasse : ''
        }
      })
    }
    setEnCours(true)
    setErreur(null)
    try {
      onEnregistre(await window.bureau.serveurs.enregistrer(saisie))
    } catch (e) {
      setErreur(messageErreur(e))
      setEnCours(false)
    }
  }

  return (
    <form
      onSubmit={enregistrer}
      className="flex min-h-0 flex-col gap-6"
      aria-describedby={erreur ? `${id}-erreur` : undefined}
    >
      <DialogHeader>
        <DialogTitle>{serveur ? `Serveur « ${serveur.nom} »` : 'Nouveau serveur'}</DialogTitle>
        <DialogDescription>
          Par SSH. Windows chiffre les mots de passe sur ce poste ; les agents ne voient que le nom
          du serveur et ceux de ses comptes.
          {amorce && " L'adresse vient d'un agent : vérifiez-la, le mot de passe lui sera envoyé."}
        </DialogDescription>
      </DialogHeader>

      <div className="cascade-champs -mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto px-1 py-0.5">
        <div className="space-y-2">
          <Label htmlFor={`${id}-nom`}>Nom</Label>
          <Input
            id={`${id}-nom`}
            value={champs.nom}
            onChange={(e) => changer('nom', e.target.value)}
            aria-required
            autoComplete="off"
            placeholder="Serveur d'essai"
            aria-describedby={`${id}-aide-nom`}
          />
          <AideChamp id={`${id}-aide-nom`}>
            Les agents désignent le serveur par ce nom ; ils ne voient pas son adresse.
          </AideChamp>
        </div>

        <div className="grid grid-cols-[1fr_120px] gap-4">
          <div className="space-y-2">
            <Label htmlFor={`${id}-hote`}>Adresse</Label>
            <Input
              id={`${id}-hote`}
              value={champs.hote}
              onChange={(e) => changer('hote', e.target.value)}
              aria-required
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-code"
              aria-describedby={`${id}-aide-hote`}
            />
            <AideChamp id={`${id}-aide-hote`}>Nom du serveur ou adresse IP.</AideChamp>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-port`}>Port</Label>
            <Input
              id={`${id}-port`}
              value={champs.port}
              onChange={(e) => changer('port', e.target.value)}
              aria-required
              inputMode="numeric"
              autoComplete="off"
              className="font-mono text-code"
            />
          </div>
        </div>

        <fieldset className="space-y-3 rounded-lg bg-fond-page px-4 py-3">
          <legend className="sr-only">Comptes</legend>
          {comptes.map((compte, rang) => (
            <div key={compte.cle} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <div className="space-y-2">
                <Label htmlFor={`${id}-utilisateur-${compte.cle}`}>
                  Compte{comptes.length > 1 && ` ${rang + 1}`}
                </Label>
                <Input
                  id={`${id}-utilisateur-${compte.cle}`}
                  value={compte.utilisateur}
                  onChange={(e) =>
                    setComptes((avant) =>
                      avant.map((c) =>
                        c.cle === compte.cle ? { ...c, utilisateur: e.target.value } : c
                      )
                    )
                  }
                  aria-required
                  autoComplete="off"
                  spellCheck={false}
                  aria-describedby={`${id}-aide-comptes`}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${id}-${compte.cle}`}>Mot de passe</Label>
                <Input
                  id={`${id}-${compte.cle}`}
                  name={champMotDePasse(compte.cle)}
                  type="password"
                  autoComplete="new-password"
                  aria-required={compte.id === undefined}
                  placeholder={compte.id === undefined ? undefined : 'Conservé'}
                  aria-describedby={`${id}-aide-comptes`}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="mb-0.5"
                disabled={comptes.length === 1}
                aria-label={`Retirer le compte ${compte.utilisateur || rang + 1}`}
                title="Retirer ce compte"
                onClick={() => setComptes((avant) => avant.filter((c) => c.cle !== compte.cle))}
              >
                <Trash2 strokeWidth={1.75} />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setComptes((avant) => [...avant, { cle: crypto.randomUUID(), utilisateur: '' }])
            }
          >
            <Plus strokeWidth={1.75} />
            Ajouter un compte
          </Button>
          <AideChamp id={`${id}-aide-comptes`}>
            Chaque compte a son mot de passe, chiffré par Windows et jamais réaffiché.
            {serveur && " Laissé vide, il est conservé, sauf si l'adresse ou le compte change."}
          </AideChamp>
        </fieldset>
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
