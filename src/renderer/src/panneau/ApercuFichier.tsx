import { useEffect, useState } from 'react'
import { AppWindow, ArrowLeft, FileQuestion } from 'lucide-react'
import type { ContenuFichier } from '@shared/contrat'
import { EtatVide } from '@renderer/components/EtatVide'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { familleDe } from './coloration'
import { actionsPanneau } from './etat-panneau'
import { LigneColoree } from './LigneColoree'

/** Le texte est posé par paquets : le navigateur ne dessine que ceux qui sont à l'écran. */
const LIGNES_PAR_PAQUET = 100

function Texte({ chemin, texte }: { chemin: string; texte: string }): React.JSX.Element {
  const famille = familleDe(chemin)
  const lignes = texte.replace(/\r?\n$/, '').split(/\r?\n/)
  const paquets = Array.from({ length: Math.ceil(lignes.length / LIGNES_PAR_PAQUET) }, (_, rang) =>
    lignes.slice(rang * LIGNES_PAR_PAQUET, (rang + 1) * LIGNES_PAR_PAQUET)
  )
  return (
    <div className="py-2 font-mono text-petite leading-5">
      {paquets.map((paquet, rang) => (
        <div
          key={rang}
          className="[content-visibility:auto]"
          style={{ containIntrinsicSize: `auto ${paquet.length * 20}px` }}
        >
          {paquet.map((ligne, position) => (
            <div key={position} className="grid grid-cols-[3.25rem_1fr]">
              <span
                aria-hidden="true"
                className="pr-3 text-right text-texte-pale tabular-nums select-none"
              >
                {rang * LIGNES_PAR_PAQUET + position + 1}
              </span>
              <span className="pr-3 break-all whitespace-pre-wrap text-texte">
                <LigneColoree texte={ligne} famille={famille} />
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/** L'aperçu d'un fichier du projet. À remonter pour chaque fichier et à chaque relecture. */
export function ApercuFichier({
  projetId,
  chemin,
  onFermer
}: {
  projetId: string
  chemin: string
  onFermer(): void
}): React.JSX.Element {
  const [contenu, setContenu] = useState<ContenuFichier | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    let actif = true
    window.bureau.fichiers.lire(projetId, chemin).then(
      (lu) => actif && setContenu(lu),
      (e: unknown) => actif && setErreur(messageErreur(e))
    )
    return () => {
      actif = false
    }
  }, [projetId, chemin])

  async function voirLaPage(): Promise<void> {
    setErreur(null)
    try {
      await window.bureau.navigateur.ouvrirPage(projetId, chemin)
      actionsPanneau.montrer('page')
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-bordure-ligne px-3">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Revenir aux fichiers"
          onClick={onFermer}
          className="@min-[600px]:hidden"
        >
          <ArrowLeft strokeWidth={1.75} />
        </Button>
        <p title={chemin} className="min-w-0 flex-1 truncate text-petite text-texte-doux">
          {chemin}
        </p>
        {/\.html?$/i.test(chemin) && (
          <Button variant="outline" size="xs" onClick={() => void voirLaPage()}>
            <AppWindow strokeWidth={1.75} />
            Voir la page
          </Button>
        )}
      </div>
      {erreur && <MessageErreur className="px-4 py-3">{erreur}</MessageErreur>}
      <div className="min-h-0 flex-1 overflow-auto">
        {contenu?.type === 'texte' && (
          <>
            <Texte chemin={chemin} texte={contenu.texte} />
            {contenu.tronque && (
              <p className="px-4 pb-4 text-petite text-texte-doux">
                Fichier trop long : seul son début est montré.
              </p>
            )}
          </>
        )}
        {contenu?.type === 'image' && (
          <img src={contenu.adresse} alt={chemin} className="mx-auto max-w-full p-4" />
        )}
        {contenu?.type === 'illisible' && (
          <EtatVide className="h-full" icone={FileQuestion} titre={contenu.raison} />
        )}
      </div>
    </div>
  )
}
