import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'

interface ProprietesBlocFormulaire {
  /** Identifiant du titre, relié au bloc pour les lecteurs d'écran. */
  idTitre: string
  titre: string
  /** Place dans la cascade d'entrée de la page. */
  rang: number
  /** Ce que la saisie a de différent des réglages enregistrés : le bouton n'agit que s'il y en a. */
  modifie: boolean
  /** Enregistre la saisie ; une erreur levée s'affiche sous le bloc, en une phrase. */
  onEnregistrer(): Promise<void>
  children: ReactNode
}

/** Un bloc de réglages indépendant : ses champs, son bouton « Enregistrer » et son résultat. Les
 *  blocs d'une page ne partagent aucun état, ils s'ajoutent ou se retirent sans toucher aux autres. */
export function BlocFormulaire({
  idTitre,
  titre,
  rang,
  modifie,
  onEnregistrer,
  children
}: ProprietesBlocFormulaire): React.JSX.Element {
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enregistre, setEnregistre] = useState(false)
  // La confirmation s'efface dès que la saisie change de nouveau.
  const confirmation = enregistre && !modifie

  async function soumettre(evenement: FormEvent): Promise<void> {
    evenement.preventDefault()
    setEnCours(true)
    setErreur(null)
    setEnregistre(false)
    try {
      await onEnregistrer()
      setEnregistre(true)
    } catch (echec) {
      setErreur(messageErreur(echec))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <section
      aria-labelledby={idTitre}
      className="cascade-page rounded-lg border border-bordure bg-surface px-5 pt-4 pb-5"
      style={{ '--rang': rang } as CSSProperties}
    >
      <h2
        id={idTitre}
        className="mb-3 text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
      >
        {titre}
      </h2>
      {/* Sans validation native : la bulle du navigateur céderait la place au message du moteur. */}
      <form onSubmit={soumettre} onChange={() => setErreur(null)} noValidate className="space-y-5">
        {children}
        <div className="flex items-center justify-end gap-4">
          <div role="status" className="min-w-0 flex-1 text-libelle">
            {confirmation && (
              <p className="fondu flex items-center gap-1.5 text-succes-texte">
                <CircleCheck aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
                Enregistré.
              </p>
            )}
            {erreur && (
              <p role="alert" className="fondu flex items-start gap-2 text-danger-texte">
                <CircleAlert
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                  strokeWidth={1.75}
                />
                {erreur}
              </p>
            )}
          </div>
          <Button type="submit" variant="outline" disabled={!modifie || enCours}>
            {enCours ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </form>
    </section>
  )
}
