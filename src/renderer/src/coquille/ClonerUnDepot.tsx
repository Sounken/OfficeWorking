import { useEffect, useId, useRef } from 'react'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { Input, Label } from '@renderer/components/ui/champs'
import type { Clonage } from './useClonage'

interface ProprietesClonerUnDepot {
  clonage: Clonage
  /** Un autre import est en cours. */
  occupe: boolean
}

/** Coller le lien d'un dépôt : il est cloné sur ce poste, puis importé. */
export function ClonerUnDepot({ clonage, occupe }: ProprietesClonerUnDepot): React.JSX.Element {
  const { lien, parent, enCours, erreur } = clonage
  const aImporter = erreur?.aImporter
  const id = useId()

  const proposer = useRef(clonage.proposerParent)
  useEffect(() => {
    void proposer.current()
  }, [])

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void clonage.cloner()
      }}
      noValidate
      className="space-y-2"
    >
      <Label htmlFor={`${id}-lien`}>Lien du dépôt</Label>
      <div className="flex gap-2">
        <Input
          id={`${id}-lien`}
          value={lien}
          onChange={(e) => clonage.changerLien(e.target.value)}
          disabled={enCours}
          autoComplete="off"
          spellCheck={false}
          placeholder="https://gitea.exemple.fr/equipe/projet"
          className="font-mono text-code"
          aria-describedby={`${id}-dossier`}
        />
        <Button
          type="submit"
          className="h-9 shrink-0"
          disabled={occupe || enCours || parent === null || lien.trim() === ''}
        >
          {enCours ? 'Récupération…' : 'Récupérer'}
        </Button>
      </div>
      {parent !== null && (
        <p id={`${id}-dossier`} className="flex items-center gap-1 text-petite text-texte-doux">
          <span className="min-w-0 truncate">
            Rangé dans <span className="font-mono">{parent}</span>
          </span>
          <Button
            type="button"
            variant="link"
            size="xs"
            disabled={enCours}
            onClick={() => void clonage.changerParent()}
          >
            Changer…
          </Button>
        </p>
      )}
      {erreur && (
        <div className="space-y-2">
          <MessageErreur>{erreur.message}</MessageErreur>
          {erreur.detail && (
            <pre className="max-h-48 overflow-auto rounded-md bg-fond-page px-3 py-2 font-mono text-petite whitespace-pre-wrap text-texte-doux select-text">
              {erreur.detail}
            </pre>
          )}
          {aImporter !== undefined && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={occupe || enCours}
              onClick={() => void clonage.importer(aImporter)}
            >
              Importer ce dépôt
            </Button>
          )}
        </div>
      )}
    </form>
  )
}
