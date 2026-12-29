import { useId, useState, type FormEvent } from 'react'
import { CircleAlert } from 'lucide-react'
import type { ContenuProposition, ConnexionBase, SaisieConnexion } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { AideChamp, Checkbox, Input, Label } from '@renderer/components/ui/champs'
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

type AmorceConnexion = Extract<ContenuProposition, { type: 'connexion' }>['champs']

interface ProprietesModaleConnexion {
  ouverte: boolean
  /** La connexion à modifier ; `null` pour en créer une. */
  connexion: ConnexionBase | null
  /** Ce qu'un agent a préparé pour une nouvelle connexion. */
  amorce?: AmorceConnexion
  onEnregistree(connexion: ConnexionBase): void
  onFermer(): void
}

/** Création ou modification d'une connexion à une base SQL Server. */
export function ModaleConnexion({
  ouverte,
  connexion,
  amorce,
  onEnregistree,
  onFermer
}: ProprietesModaleConnexion): React.JSX.Element {
  return (
    <Dialog open={ouverte} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent className="flex flex-col sm:max-w-[640px]">
        <ContenuConnexion
          key={connexion?.id ?? 'nouvelle-connexion'}
          connexion={connexion}
          amorce={amorce}
          onEnregistree={onEnregistree}
        />
      </DialogContent>
    </Dialog>
  )
}

type Champs = Omit<ConnexionBase, 'id' | 'base'> & { base: string }

const NOUVELLE_CONNEXION: Champs = {
  nom: '',
  serveur: '',
  base: '',
  utilisateur: '',
  chiffrerEchange: true,
  accepterCertificatInconnu: false
}

/** Le nom du champ du mot de passe, lu dans le formulaire au seul moment de l'envoi. */
const CHAMP_MOT_DE_PASSE = 'motDePasse'

function ContenuConnexion({
  connexion,
  amorce,
  onEnregistree
}: {
  connexion: ConnexionBase | null
  amorce: AmorceConnexion | undefined
  onEnregistree(connexion: ConnexionBase): void
}): React.JSX.Element {
  const creation = connexion === null
  const [champs, setChamps] = useState<Champs>(() =>
    connexion
      ? {
          nom: connexion.nom,
          serveur: connexion.serveur,
          base: connexion.base ?? '',
          utilisateur: connexion.utilisateur,
          chiffrerEchange: connexion.chiffrerEchange,
          accepterCertificatInconnu: connexion.accepterCertificatInconnu
        }
      : { ...NOUVELLE_CONNEXION, ...amorce, base: amorce?.base ?? '' }
  )
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const id = useId()

  function changer<C extends keyof Champs>(cle: C, valeur: Champs[C]): void {
    setChamps((avant) => ({ ...avant, [cle]: valeur }))
  }

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    // Le mot de passe n'entre jamais dans l'état React : il est lu dans le champ au moment de
    // l'envoi et ne va que dans l'appel au moteur.
    const motDePasse = new FormData(evenement.currentTarget).get(CHAMP_MOT_DE_PASSE)
    const saisie: SaisieConnexion = {
      ...champs,
      ...(connexion ? { id: connexion.id } : {}),
      base: champs.base.trim() === '' ? null : champs.base,
      motDePasse: typeof motDePasse === 'string' ? motDePasse : ''
    }
    setEnCours(true)
    setErreur(null)
    try {
      onEnregistree(await window.bureau.connexions.enregistrer(saisie))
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
        <DialogTitle>
          {creation ? 'Nouvelle connexion' : `Connexion « ${connexion.nom} »`}
        </DialogTitle>
        <DialogDescription>
          SQL Server uniquement. Windows chiffre le mot de passe sur ce poste ; les agents ne voient
          que le nom de la connexion.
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
            placeholder="Planning du bloc"
            aria-describedby={`${id}-aide-nom`}
          />
          <AideChamp id={`${id}-aide-nom`}>
            Le seul nom que les agents voient : ils désignent la base par lui.
          </AideChamp>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor={`${id}-serveur`}>Serveur</Label>
            <Input
              id={`${id}-serveur`}
              value={champs.serveur}
              onChange={(e) => changer('serveur', e.target.value)}
              aria-required
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-code"
              aria-describedby={`${id}-aide-serveur`}
            />
            <AideChamp id={`${id}-aide-serveur`}>
              <code className="font-mono">hote</code>,{' '}
              <code className="font-mono">hote\instance</code> ou{' '}
              <code className="font-mono">hote,port</code>
            </AideChamp>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-base`}>
              Base <span className="font-normal text-texte-doux">(facultative)</span>
            </Label>
            <Input
              id={`${id}-base`}
              value={champs.base}
              onChange={(e) => changer('base', e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-code"
              aria-describedby={`${id}-aide-base`}
            />
            <AideChamp id={`${id}-aide-base`}>Vide : la base par défaut du compte.</AideChamp>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor={`${id}-utilisateur`}>Utilisateur</Label>
            <Input
              id={`${id}-utilisateur`}
              value={champs.utilisateur}
              onChange={(e) => changer('utilisateur', e.target.value)}
              aria-required
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-mot-de-passe`}>Mot de passe</Label>
            <Input
              id={`${id}-mot-de-passe`}
              name={CHAMP_MOT_DE_PASSE}
              type="password"
              autoComplete="new-password"
              aria-required={creation}
              placeholder={creation ? undefined : 'Conservé'}
              aria-describedby={`${id}-aide-mot-de-passe`}
            />
            <AideChamp id={`${id}-aide-mot-de-passe`}>
              {creation
                ? 'Chiffré par Windows, jamais réaffiché.'
                : 'Laissé vide, le mot de passe enregistré est conservé.'}
            </AideChamp>
          </div>
        </div>

        <div className="space-y-3 rounded-lg bg-fond-page px-4 py-3">
          <div className="flex items-start gap-2">
            <Checkbox
              id={`${id}-chiffrer`}
              checked={champs.chiffrerEchange}
              onCheckedChange={(valeur) => changer('chiffrerEchange', valeur === true)}
              aria-describedby={`${id}-aide-chiffrer`}
              className="mt-px"
            />
            <div className="space-y-0.5">
              <Label htmlFor={`${id}-chiffrer`}>Chiffrer l&apos;échange</Label>
              <AideChamp id={`${id}-aide-chiffrer`}>
                À décocher seulement pour un serveur ancien qui refuse le chiffrement.
              </AideChamp>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Checkbox
              id={`${id}-certificat`}
              checked={champs.accepterCertificatInconnu}
              onCheckedChange={(valeur) => changer('accepterCertificatInconnu', valeur === true)}
              aria-describedby={`${id}-aide-certificat`}
              className="mt-px"
            />
            <div className="space-y-0.5">
              <Label htmlFor={`${id}-certificat`}>Accepter un certificat non vérifié</Label>
              <AideChamp id={`${id}-aide-certificat`}>
                Cas courant d&apos;un serveur interne au certificat auto-signé.
              </AideChamp>
            </div>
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
