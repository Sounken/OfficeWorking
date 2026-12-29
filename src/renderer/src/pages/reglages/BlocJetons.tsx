import { useEffect, useId, useState, type CSSProperties, type FormEvent } from 'react'
import { KeyRound, Trash2 } from 'lucide-react'
import type { JetonDepot } from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { AideChamp, Input, Label } from '@renderer/components/ui/champs'
import { messageErreur } from '@renderer/lib/erreurs'

const NOMS = { github: 'GitHub', gitea: 'Gitea' } as const

/** Les jetons d'accès aux sites des dépôts, un par site. Un jeton enregistré n'est jamais réaffiché :
 *  il se remplace ou se retire. */
export function BlocJetons({ rang }: { rang: number }): React.JSX.Element {
  const [jetons, setJetons] = useState<JetonDepot[]>([])
  const [adresse, setAdresse] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enregistre, setEnregistre] = useState(false)
  const [aRetirer, setARetirer] = useState('')
  const [confirmation, setConfirmation] = useState(false)
  const id = useId()

  useEffect(() => {
    let actif = true
    window.bureau.depot.jetons().then(
      (lus) => actif && setJetons(lus),
      (echec: unknown) => actif && setErreur(messageErreur(echec))
    )
    return () => {
      actif = false
    }
  }, [])

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    // Un jeton n'entre jamais dans l'état React : il est lu dans son champ au moment de l'envoi et
    // ne va que dans l'appel au moteur.
    const formulaire = evenement.currentTarget
    const jeton = new FormData(formulaire).get('jeton')
    setEnCours(true)
    setErreur(null)
    setEnregistre(false)
    try {
      setJetons(
        await window.bureau.depot.enregistrerJeton({
          adresse,
          jeton: typeof jeton === 'string' ? jeton : ''
        })
      )
      formulaire.reset()
      setAdresse('')
      setEnregistre(true)
    } catch (echec) {
      setErreur(messageErreur(echec))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <section
      aria-labelledby={`${id}-bloc`}
      className="cascade-page space-y-5 rounded-lg border border-bordure bg-surface px-5 pt-4 pb-5"
      style={{ '--rang': rang } as CSSProperties}
    >
      <div>
        <h2
          id={`${id}-bloc`}
          className="mb-3 text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
        >
          Jetons d&apos;accès
        </h2>
        <p className="text-libelle text-texte-doux">
          Pour ouvrir et fusionner une PR depuis l&apos;onglet Changes. Windows chiffre chaque jeton
          sur ce poste ; il ne part que vers le site pour lequel vous l&apos;avez saisi, et les
          agents n&apos;y ont pas accès. Le push garde l&apos;authentification de Git.
        </p>
      </div>

      {jetons.length > 0 && (
        <ul
          aria-label="Sites enregistrés"
          className="divide-y divide-bordure-ligne rounded-lg border border-bordure-ligne"
        >
          {jetons.map(({ site, hebergeur }) => (
            <li key={site} className="flex items-center gap-3 px-3 py-2">
              <KeyRound
                aria-hidden="true"
                className="size-4 shrink-0 text-texte-pale"
                strokeWidth={1.75}
              />
              <span className="min-w-0 truncate font-mono text-code text-texte">{site}</span>
              <span className="text-petite text-texte-doux">{NOMS[hebergeur]}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                className="ml-auto"
                aria-label={`Retirer le jeton de ${site}`}
                title={`Retirer le jeton de ${site}`}
                onClick={() => {
                  setARetirer(site)
                  setConfirmation(true)
                }}
              >
                <Trash2 strokeWidth={1.75} />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={enregistrer}
        onChange={() => {
          setErreur(null)
          setEnregistre(false)
        }}
        noValidate
        className="space-y-4"
      >
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-adresse`}>Adresse du site</Label>
          <Input
            id={`${id}-adresse`}
            value={adresse}
            onChange={(e) => setAdresse(e.target.value)}
            aria-required
            autoComplete="off"
            spellCheck={false}
            placeholder="https://github.com"
            className="font-mono text-code"
            aria-describedby={`${id}-aide-adresse`}
          />
          <AideChamp id={`${id}-aide-adresse`}>
            La même que dans l&apos;adresse du dépôt, avec son port.
            {/^\s*http:/i.test(adresse) &&
              ' En http, le jeton circule en clair sur le réseau : à réserver à un site interne.'}
          </AideChamp>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-jeton`}>Jeton</Label>
          <Input
            id={`${id}-jeton`}
            name="jeton"
            type="password"
            autoComplete="new-password"
            aria-required
            aria-describedby={`${id}-aide-jeton`}
          />
          <AideChamp id={`${id}-aide-jeton`}>
            Sur Gitea : droit « repository » en lecture et écriture. Sur GitHub : jeton à grain fin,
            droits « Pull requests » et « Contents » en écriture. Un nouveau jeton remplace celui du
            même site.
          </AideChamp>
        </div>
        <div className="flex items-center justify-end gap-4">
          <div role="status" className="min-w-0 flex-1 text-libelle text-succes-texte">
            {enregistre && <p className="fondu">Jeton enregistré.</p>}
          </div>
          <Button type="submit" variant="outline" disabled={enCours || adresse.trim() === ''}>
            {enCours ? 'Enregistrement…' : 'Enregistrer le jeton'}
          </Button>
        </div>
        {erreur && <MessageErreur>{erreur}</MessageErreur>}
      </form>

      <Confirmation
        ouverte={confirmation}
        onOuvertureChange={setConfirmation}
        titre={`Retirer le jeton de ${aRetirer} ?`}
        description="Il est effacé de ce poste. Il reste valable sur le site tant que vous ne l'y révoquez pas."
        libelleAction="Retirer"
        onConfirmer={async () => setJetons(await window.bureau.depot.supprimerJeton(aRetirer))}
      />
    </section>
  )
}
