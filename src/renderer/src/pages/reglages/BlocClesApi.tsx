import { useEffect, useId, useState, type CSSProperties, type FormEvent } from 'react'
import { KeyRound, Trash2 } from 'lucide-react'
import type { CleApi } from '@shared/contrat'
import { ENTETE_PAR_DEFAUT, SERVICES_API, type ServiceApi } from '@shared/services-api'
import { Confirmation } from '@renderer/components/Confirmation'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { AideChamp, Checkbox, Input, Label } from '@renderer/components/ui/champs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'

const SERVICES = Object.keys(SERVICES_API) as ServiceApi[]

/** Un webhook ne sert qu'à envoyer : en lecture seule, il ne servirait à rien. */
const ecritParNature = (service: ServiceApi): boolean => service === 'discord_webhook'

/** Les clés des services que les agents appellent. Une clé enregistrée n'est jamais réaffichée :
 *  elle se remplace ou se retire. */
export function BlocClesApi({ rang }: { rang: number }): React.JSX.Element {
  const [cles, setCles] = useState<CleApi[]>([])
  const [erreurListe, setErreurListe] = useState<string | null>(null)
  const id = useId()

  useEffect(() => {
    let actif = true
    window.bureau.clesApi.lister().then(
      (lues) => actif && setCles(lues),
      (e: unknown) => actif && setErreurListe(messageErreur(e))
    )
    return () => {
      actif = false
    }
  }, [])

  return (
    <section
      aria-labelledby={`${id}-bloc`}
      className="cascade-page space-y-6"
      style={{ '--rang': rang } as CSSProperties}
    >
      <div>
        <h2 id={`${id}-bloc`} className="mb-2 text-sous-titre font-semibold text-texte">
          Clés API
        </h2>
        <p className="text-libelle text-texte-doux">
          Pour que les agents lisent et modifient vos services. Windows chiffre chaque clé sur ce
          poste ; les agents s&apos;en servent sans la voir, et elle ne part que vers son service.
        </p>
      </div>
      {erreurListe && <MessageErreur>{erreurListe}</MessageErreur>}
      {cles.length > 0 && (
        <ul
          aria-label="Clés enregistrées"
          className="divide-y divide-bordure-ligne rounded-lg border border-bordure-ligne"
        >
          {cles.map((cle) => (
            <LigneCle key={cle.id} cle={cle} onChange={setCles} />
          ))}
        </ul>
      )}
      <NouvelleCle onAjout={setCles} />
    </section>
  )
}

function LigneCle({
  cle,
  onChange
}: {
  cle: CleApi
  onChange(cles: CleApi[]): void
}): React.JSX.Element {
  const [essai, setEssai] = useState<{ reussi: boolean; message: string } | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [confirmation, setConfirmation] = useState(false)
  const id = useId()
  const { libelle, essai: cheminEssai } = SERVICES_API[cle.service]

  async function mener(action: () => Promise<void>): Promise<void> {
    setEnCours(true)
    setEssai(null)
    try {
      await action()
    } catch (e) {
      setEssai({ reussi: false, message: messageErreur(e) })
    } finally {
      setEnCours(false)
    }
  }

  return (
    <li className="space-y-1 px-3 py-2">
      <div className="flex items-center gap-3">
        <KeyRound
          aria-hidden="true"
          className="size-4 shrink-0 text-texte-pale"
          strokeWidth={1.75}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-libelle font-medium text-texte">{cle.nom}</p>
          <p className="truncate text-petite text-texte-doux" title={cle.adresse}>
            {libelle !== cle.nom && `${libelle} · `}
            <span className="font-mono">{cle.adresse}</span>
          </p>
        </div>
        <Checkbox
          id={`${id}-ecriture`}
          checked={cle.ecriture}
          disabled={enCours}
          onCheckedChange={(coche) =>
            void mener(async () =>
              onChange(await window.bureau.clesApi.changerEcriture(cle.id, coche === true))
            )
          }
        />
        <label htmlFor={`${id}-ecriture`} className="-ml-1 text-libelle text-texte">
          Écriture
        </label>
        {cheminEssai !== null && (
          <Button
            variant="outline"
            size="sm"
            disabled={enCours}
            onClick={() =>
              void mener(async () => setEssai(await window.bureau.clesApi.essayer(cle.id)))
            }
          >
            Essayer
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Retirer la clé « ${cle.nom} »`}
          title={`Retirer la clé « ${cle.nom} »`}
          onClick={() => setConfirmation(true)}
        >
          <Trash2 strokeWidth={1.75} />
        </Button>
      </div>
      {essai && (
        <p
          role="status"
          className={cn(
            'fondu pl-7 text-petite',
            essai.reussi ? 'text-succes-texte' : 'text-danger-texte'
          )}
        >
          {essai.message}
        </p>
      )}
      <Confirmation
        ouverte={confirmation}
        onOuvertureChange={setConfirmation}
        titre={`Retirer la clé « ${cle.nom} » ?`}
        description="Elle est effacée de ce poste. Elle reste valable chez le service tant que vous ne l'y révoquez pas."
        libelleAction="Retirer"
        onConfirmer={async () => onChange(await window.bureau.clesApi.supprimer(cle.id))}
      />
    </li>
  )
}

function NouvelleCle({ onAjout }: { onAjout(cles: CleApi[]): void }): React.JSX.Element {
  const [service, setService] = useState<ServiceApi>('planka')
  const [nom, setNom] = useState('')
  const [adresse, setAdresse] = useState('')
  const [entete, setEntete] = useState(ENTETE_PAR_DEFAUT)
  const [ecriture, setEcriture] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enregistree, setEnregistree] = useState(false)
  const id = useId()
  const definition = SERVICES_API[service]

  function changerDeService(choisi: ServiceApi): void {
    setService(choisi)
    setEcriture(ecritParNature(choisi))
    setErreur(null)
    setEnregistree(false)
  }

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    // Une clé n'entre jamais dans l'état React : elle est lue dans son champ au moment de l'envoi
    // et ne va que dans l'appel au moteur.
    const formulaire = evenement.currentTarget
    const saisie = new FormData(formulaire)
    const secrets = Object.fromEntries(
      definition.secrets.map((champ) => [champ.nom, String(saisie.get(champ.nom) ?? '')])
    )
    setEnCours(true)
    setErreur(null)
    setEnregistree(false)
    try {
      onAjout(
        await window.bureau.clesApi.enregistrer({
          nom,
          service,
          adresse,
          entete,
          ecriture,
          secrets
        })
      )
      formulaire.reset()
      setNom('')
      setAdresse('')
      setEntete(ENTETE_PAR_DEFAUT)
      setEcriture(ecritParNature(service))
      setEnregistree(true)
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <form
      onSubmit={enregistrer}
      onChange={() => {
        setErreur(null)
        setEnregistree(false)
      }}
      noValidate
      className="space-y-4"
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor={`${id}-service`}>Service</Label>
          <Select
            value={service}
            onValueChange={(choisi) => changerDeService(choisi as ServiceApi)}
          >
            <SelectTrigger id={`${id}-service`} className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SERVICES.map((candidat) => (
                <SelectItem key={candidat} value={candidat}>
                  {SERVICES_API[candidat].libelle}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-nom`}>Nom</Label>
          <Input
            id={`${id}-nom`}
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            autoComplete="off"
            placeholder={definition.libelle}
          />
        </div>
      </div>
      {definition.adresse === null && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-adresse`}>Adresse du service</Label>
          <Input
            id={`${id}-adresse`}
            value={adresse}
            onChange={(e) => setAdresse(e.target.value)}
            aria-required
            autoComplete="off"
            spellCheck={false}
            placeholder={definition.exemple}
            className="font-mono text-code"
          />
          {/^\s*http:/i.test(adresse) && (
            <AideChamp>
              En http, la clé circule en clair sur le réseau : à réserver à un service interne.
            </AideChamp>
          )}
        </div>
      )}
      {service === 'autre' && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-entete`}>En-tête qui porte la clé</Label>
          <Input
            id={`${id}-entete`}
            value={entete}
            onChange={(e) => setEntete(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="font-mono text-code"
            aria-describedby={`${id}-aide-entete`}
          />
          <AideChamp id={`${id}-aide-entete`}>
            La clé est ajoutée à la fin. Pour un en-tête sans préfixe : « X-Api-Key: ».
          </AideChamp>
        </div>
      )}
      {definition.secrets.map((champ) => (
        // Remonté à chaque service : une clé tapée pour l'un ne passe pas à l'autre.
        <div key={`${service}-${champ.nom}`} className="space-y-2">
          <Label htmlFor={`${id}-${champ.nom}`}>{champ.libelle}</Label>
          <Input
            id={`${id}-${champ.nom}`}
            name={champ.nom}
            type="password"
            autoComplete="new-password"
            aria-required
          />
        </div>
      ))}
      {definition.aide !== '' && <AideChamp>{definition.aide}</AideChamp>}
      <div className="flex items-start gap-2">
        <Checkbox
          id={`${id}-ecriture`}
          checked={ecriture}
          onCheckedChange={(coche) => setEcriture(coche === true)}
          className="mt-0.5"
        />
        <label htmlFor={`${id}-ecriture`} className="text-libelle text-texte">
          Les agents peuvent aussi écrire : créer, modifier, supprimer
        </label>
      </div>
      <div className="flex items-center justify-end gap-4">
        <div role="status" className="min-w-0 flex-1 text-libelle text-succes-texte">
          {enregistree && <p className="fondu">Clé enregistrée.</p>}
        </div>
        <Button type="submit" variant="outline" disabled={enCours}>
          {enCours ? 'Enregistrement…' : 'Enregistrer la clé'}
        </Button>
      </div>
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
    </form>
  )
}
