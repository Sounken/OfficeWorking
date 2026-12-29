import { useEffect, useId, useState, type CSSProperties } from 'react'
import { FolderOpen, NotebookText } from 'lucide-react'
import type { CoffreObsidian } from '@shared/contrat'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { compter } from '@renderer/lib/format'

/** Le coffre Obsidian relié à l'application, et les projets qu'il décrit. */
export function BlocObsidian({ rang }: { rang: number }): React.JSX.Element {
  const [coffre, setCoffre] = useState<CoffreObsidian | null>(null)
  const [lu, setLu] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const id = useId()

  useEffect(() => {
    let actif = true
    window.bureau.obsidian
      .coffre()
      .then(
        (relie) => actif && setCoffre(relie),
        (echec: unknown) => actif && setErreur(messageErreur(echec))
      )
      .finally(() => actif && setLu(true))
    return () => {
      actif = false
    }
  }, [])

  async function agir(action: () => Promise<void>): Promise<void> {
    setEnCours(true)
    setErreur(null)
    try {
      await action()
    } catch (echec) {
      setErreur(messageErreur(echec))
    } finally {
      setEnCours(false)
    }
  }

  const choisir = (): Promise<void> =>
    agir(async () => {
      const choisi = await window.bureau.obsidian.choisir()
      if (choisi) setCoffre(choisi)
    })
  const retirer = (): Promise<void> =>
    agir(async () => {
      await window.bureau.obsidian.retirer()
      setCoffre(null)
    })

  return (
    <section
      aria-labelledby={`${id}-bloc`}
      className="cascade-page space-y-4"
      style={{ '--rang': rang } as CSSProperties}
    >
      <div>
        <h2 id={`${id}-bloc`} className="mb-2 text-sous-titre font-semibold text-texte">
          Coffre Obsidian
        </h2>
        <p className="text-libelle text-texte-doux">
          Un clic sur le nom d&apos;un projet, en haut d&apos;un fil, montre alors son serveur, ses
          bases et son état. La fiche d&apos;un projet est la note qui cite son dossier dans «
          depots », sinon celle qui porte son nom. L&apos;application lit les notes, sans les
          modifier.
        </p>
      </div>

      {coffre && (
        <div className="space-y-2 rounded-lg border border-bordure-ligne px-3 py-3">
          <div className="flex items-center gap-3">
            <NotebookText
              aria-hidden="true"
              className="size-4 shrink-0 text-texte-pale"
              strokeWidth={1.75}
            />
            <span className="min-w-0 flex-1 truncate font-mono text-code text-texte">
              {coffre.dossier}
            </span>
          </div>
          {coffre.erreur ? (
            <MessageErreur>{coffre.erreur}</MessageErreur>
          ) : (
            <p className="pl-7 text-libelle text-texte-doux">
              {compter(coffre.reconnus.length, 'projet a sa fiche', 'projets ont leur fiche')}
              {coffre.sansFiche.length > 0 && `. Sans fiche : ${coffre.sansFiche.join(', ')}`}.
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        {coffre && (
          <Button variant="ghost" disabled={enCours} onClick={() => void retirer()}>
            Ne plus relier
          </Button>
        )}
        <Button variant="outline" disabled={enCours || !lu} onClick={() => void choisir()}>
          <FolderOpen strokeWidth={1.75} />
          {coffre ? 'Changer de coffre…' : 'Choisir le coffre…'}
        </Button>
      </div>
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
    </section>
  )
}
