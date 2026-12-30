import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AppWindow, ArrowLeft, FileQuestion, Pencil } from 'lucide-react'
import type { ContenuFichier } from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { EtatVide } from '@renderer/components/EtatVide'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import {
  estModifie,
  noterBrouillon,
  noterEnregistre,
  quitterBrouillon,
  useBrouillon
} from './brouillons'
import { actionsPanneau } from './etat-panneau'
import { TexteDuFichier } from './TexteDuFichier'

/** Un fichier du projet, à lire ou à modifier. À remonter pour chaque fichier et à chaque relecture. */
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
  const [enCours, setEnCours] = useState(false)
  const [changeAilleurs, setChangeAilleurs] = useState(false)
  const [abandon, setAbandon] = useState(false)
  const brouillon = useBrouillon(projetId, chemin)
  const modifie = brouillon !== null && estModifie(brouillon)
  const affiche = useRef(true)

  useEffect(() => {
    let actif = true
    affiche.current = true
    window.bureau.fichiers.lire(projetId, chemin).then(
      (lu) => actif && setContenu(lu),
      (e: unknown) => actif && setErreur(messageErreur(e))
    )
    return () => {
      actif = false
      affiche.current = false
      quitterBrouillon(projetId, chemin)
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

  /** Reprend le fichier tel qu'il est sur le disque. */
  async function abandonner(): Promise<void> {
    // D'abord le brouillon : il s'abandonne même si le fichier n'est plus sur le disque.
    noterBrouillon(projetId, chemin, null)
    setChangeAilleurs(false)
    setErreur(null)
    try {
      setContenu(await window.bureau.fichiers.lire(projetId, chemin))
    } catch (e) {
      setContenu(null)
      setErreur(messageErreur(e))
    }
  }

  /** `remplacer` : même si le fichier a changé sur le disque entre-temps. */
  async function enregistrer(remplacer = false): Promise<void> {
    if (!brouillon || !modifie || enCours) return
    const { texte } = brouillon
    setEnCours(true)
    setErreur(null)
    try {
      const { version } = await window.bureau.fichiers.enregistrer(
        projetId,
        chemin,
        texte,
        remplacer ? null : brouillon.version
      )
      setChangeAilleurs(version === null)
      if (version === null) return
      setContenu({ type: 'texte', texte, tronque: false, version, refus: null })
      noterEnregistre(projetId, chemin, texte, version)
      if (!affiche.current) quitterBrouillon(projetId, chemin)
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnCours(false)
    }
  }

  function surTouche(evenement: KeyboardEvent): void {
    const ctrlS = evenement.key.toLowerCase() === 's' && (evenement.ctrlKey || evenement.metaKey)
    if (!ctrlS || evenement.altKey || evenement.shiftKey) return
    evenement.preventDefault()
    void enregistrer()
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col" onKeyDown={surTouche}>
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
          {modifie && <span className="text-texte"> · non enregistré</span>}
        </p>
        {/\.html?$/i.test(chemin) && (
          <Button variant="outline" size="xs" onClick={() => void voirLaPage()}>
            <AppWindow strokeWidth={1.75} />
            Voir la page
          </Button>
        )}
        {contenu?.type === 'texte' && !brouillon && contenu.version !== null && (
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              const { texte, version } = contenu
              if (version) noterBrouillon(projetId, chemin, { base: texte, version, texte })
            }}
          >
            <Pencil strokeWidth={1.75} />
            Modifier
          </Button>
        )}
        {brouillon && (
          <>
            <Button
              variant="ghost"
              size="xs"
              disabled={enCours}
              onClick={() => (modifie ? setAbandon(true) : noterBrouillon(projetId, chemin, null))}
            >
              {modifie ? 'Annuler' : 'Terminer'}
            </Button>
            <Button
              size="xs"
              disabled={!modifie || enCours}
              title="Enregistrer (Ctrl+S)"
              onClick={() => void enregistrer()}
            >
              Enregistrer
            </Button>
          </>
        )}
      </div>
      {erreur && <MessageErreur className="px-4 py-3">{erreur}</MessageErreur>}
      {brouillon && changeAilleurs && (
        <div role="alert" className="space-y-2 border-b border-bordure-ligne px-4 py-3">
          <p className="text-petite text-texte">
            Ce fichier a changé sur le disque depuis que vous l&apos;avez ouvert. Rien n&apos;est
            enregistré.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="xs" onClick={() => setAbandon(true)}>
              Reprendre celui du disque
            </Button>
            <Button variant="outline" size="xs" onClick={() => void enregistrer(true)}>
              Le remplacer par le mien
            </Button>
          </div>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto">
        {brouillon ? (
          <TexteDuFichier
            chemin={chemin}
            texte={brouillon.texte}
            onChange={(texte) => noterBrouillon(projetId, chemin, { ...brouillon, texte })}
          />
        ) : (
          contenu?.type === 'texte' && (
            <>
              <TexteDuFichier chemin={chemin} texte={contenu.texte} />
              {contenu.refus && (
                <p className="px-4 pb-4 text-petite text-texte-doux">{contenu.refus}</p>
              )}
            </>
          )
        )}
        {contenu?.type === 'image' && (
          <img src={contenu.adresse} alt={chemin} className="mx-auto max-w-full p-4" />
        )}
        {!brouillon && contenu?.type === 'illisible' && (
          <EtatVide className="h-full" icone={FileQuestion} titre={contenu.raison} />
        )}
      </div>
      <Confirmation
        ouverte={abandon}
        onOuvertureChange={setAbandon}
        titre="Abandonner vos modifications ?"
        description={`Ce que vous avez tapé dans « ${chemin} » sera perdu ; le fichier du disque ne change pas.`}
        libelleAction="Abandonner"
        onConfirmer={abandonner}
      />
    </div>
  )
}
