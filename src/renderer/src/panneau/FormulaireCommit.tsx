import { useId, useState } from 'react'
import { MESSAGE_COMMIT_MAX, type FichierACommiter } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { Checkbox, Label, Textarea } from '@renderer/components/ui/champs'
import { compter } from '@renderer/lib/format'
import { dossierCourt, nomEtDossier } from './nom-de-fichier'

const LIBELLES: Record<FichierACommiter['statut'], string | null> = {
  ajoute: 'nouveau',
  modifie: null,
  supprime: 'supprimé',
  renomme: 'renommé'
}

/** Les fichiers non commités, tous cochés d'avance, et le message du commit. */
export function FormulaireCommit({
  fichiers,
  occupe,
  onCommiter
}: {
  fichiers: FichierACommiter[]
  occupe: boolean
  onCommiter(message: string, chemins: string[]): Promise<boolean>
}): React.JSX.Element {
  // Les fichiers écartés, pas les choisis : un fichier que l'agent vient d'écrire arrive coché.
  const [ecartes, setEcartes] = useState<ReadonlySet<string>>(new Set())
  const [message, setMessage] = useState('')
  const id = useId()
  const choisis = fichiers.filter(({ chemin }) => !ecartes.has(chemin))
  const tous = choisis.length === fichiers.length
  const pret = !occupe && choisis.length > 0 && message.trim() !== ''

  function basculer(chemin: string, choisi: boolean): void {
    setEcartes((avant) => {
      const apres = new Set(avant)
      if (choisi) apres.delete(chemin)
      else apres.add(chemin)
      return apres
    })
  }

  async function commiter(): Promise<void> {
    if (!pret) return
    const fait = await onCommiter(
      message,
      choisis.map(({ chemin }) => chemin)
    )
    if (fait) setMessage('')
  }

  return (
    <form
      className="space-y-2.5"
      onSubmit={(evenement) => {
        evenement.preventDefault()
        void commiter()
      }}
    >
      <fieldset disabled={occupe} className="min-w-0">
        <legend className="sr-only">Fichiers à commiter</legend>
        <div className="flex items-center justify-between text-petite text-texte-doux">
          <span>
            {choisis.length} sur {compter(fichiers.length, 'fichier choisi', 'fichiers choisis')}
          </span>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() =>
              setEcartes(tous ? new Set(fichiers.map(({ chemin }) => chemin)) : new Set())
            }
          >
            {tous ? 'Tout décocher' : 'Tout cocher'}
          </Button>
        </div>
        <ul className="-mx-1 mt-1 max-h-36 overflow-y-auto">
          {fichiers.map((fichier, rang) => {
            const { nom, dossier } = nomEtDossier(fichier.chemin)
            const libelle = LIBELLES[fichier.statut]
            return (
              <li key={fichier.chemin}>
                <label
                  htmlFor={`${id}-${rang}`}
                  title={
                    fichier.ancienChemin
                      ? `${fichier.ancienChemin} → ${fichier.chemin}`
                      : fichier.chemin
                  }
                  className="flex h-7 items-center gap-2 rounded-md px-1 text-libelle hover:bg-fond-survol"
                >
                  <Checkbox
                    id={`${id}-${rang}`}
                    checked={!ecartes.has(fichier.chemin)}
                    onCheckedChange={(valeur) => basculer(fichier.chemin, valeur === true)}
                    className="focus-visible:-outline-offset-1"
                  />
                  <span className="min-w-0 truncate">
                    <span className="text-texte">{nom}</span>
                    {dossier && (
                      <span className="ml-1.5 text-texte-pale">{dossierCourt(dossier)}</span>
                    )}
                  </span>
                  {libelle && (
                    <span className="ml-auto shrink-0 text-petite text-texte-doux">{libelle}</span>
                  )}
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>
      <div>
        <Label htmlFor={`${id}-message`} className="sr-only">
          Message du commit
        </Label>
        <Textarea
          id={`${id}-message`}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !e.ctrlKey) return
            e.preventDefault()
            void commiter()
          }}
          maxLength={MESSAGE_COMMIT_MAX}
          rows={2}
          placeholder="Message du commit"
          className="min-h-14 px-2.5 py-1.5 text-libelle"
        />
      </div>
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={!pret}
        title="Commiter (Ctrl+Entrée)"
      >
        Commiter {compter(choisis.length, 'fichier', 'fichiers')}
      </Button>
    </form>
  )
}
