import { useEffect, useState } from 'react'
import { CircleAlert, FolderGit2, FolderOpen } from 'lucide-react'
import type { ProjetDetecte } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { dateRelative, useMaintenant } from '@renderer/lib/dates'
import { messageErreur } from '@renderer/lib/erreurs'
import { compter } from '@renderer/lib/format'
import { useMoteur } from '@renderer/moteur/contexte'
import { ClonerUnDepot } from './ClonerUnDepot'
import { useClonage, type Clonage } from './useClonage'
import { useFilDuChef } from './useFilDuChef'

interface ProprietesModaleImportProjet {
  ouverte: boolean
  onOuvrir(): void
  onFermer(): void
}

export function ModaleImportProjet({
  ouverte,
  onOuvrir,
  onFermer
}: ProprietesModaleImportProjet): React.JSX.Element {
  const clonage = useClonage(ouverte, onOuvrir)
  return (
    <Dialog
      open={ouverte}
      onOpenChange={(valeur) => {
        if (valeur) return
        clonage.quitter()
        onFermer()
      }}
    >
      <DialogContent className="flex flex-col sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle>Importer un projet</DialogTitle>
          <DialogDescription>
            Collez le lien d&apos;un dépôt, ou choisissez un dossier déjà sur ce poste.
          </DialogDescription>
        </DialogHeader>
        <ContenuImport clonage={clonage} />
      </DialogContent>
    </Dialog>
  )
}

type Detection =
  | { etat: 'chargement' }
  | { etat: 'pret'; dossiers: ProjetDetecte[] }
  | { etat: 'erreur'; message: string }

/** Monté à chaque ouverture : la détection repart de zéro. */
function ContenuImport({ clonage }: { clonage: Clonage }): React.JSX.Element {
  const { actions } = useMoteur()
  const ouvrirFilDuChef = useFilDuChef()
  const maintenant = useMaintenant()
  const [detection, setDetection] = useState<Detection>({ etat: 'chargement' })
  // Chemin du dossier en cours d'import ; chaîne vide pour le choix d'un autre dossier.
  const [importEnCours, setImportEnCours] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  const occupe = importEnCours !== null || clonage.enCours

  useEffect(() => {
    let actif = true
    window.bureau.projets.detecter().then(
      (dossiers) => actif && setDetection({ etat: 'pret', dossiers }),
      (e: unknown) => actif && setDetection({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [])

  async function importer(chemin?: string): Promise<void> {
    setImportEnCours(chemin ?? '')
    setErreur(null)
    try {
      const projet = await actions.importerProjet(chemin)
      // Le fil du chef s'ouvre aussitôt : quitter la page ferme aussi cette modale.
      if (projet) await ouvrirFilDuChef(projet.id)
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setImportEnCours(null)
    }
  }

  return (
    <>
      <div className="cascade-champs flex min-h-0 flex-col gap-4">
        <ClonerUnDepot clonage={clonage} occupe={importEnCours !== null} />
        <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-bordure">
          {detection.etat === 'chargement' && (
            <ul aria-label="Recherche des dossiers…" className="divide-y divide-bordure-ligne">
              {[0, 1, 2].map((rang) => (
                <li key={rang} className="flex h-[60px] items-center gap-3 px-4">
                  <span className="size-4 rounded bg-fond-page" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-3 w-32 rounded bg-fond-page motion-safe:animate-pulse" />
                    <span className="block h-2.5 w-56 rounded bg-fond-page motion-safe:animate-pulse" />
                  </span>
                </li>
              ))}
            </ul>
          )}
          {detection.etat === 'erreur' && (
            <p className="flex items-start gap-2 px-4 py-4 text-libelle text-danger-texte">
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
                strokeWidth={1.75}
              />
              {detection.message}
            </p>
          )}
          {detection.etat === 'pret' && detection.dossiers.length === 0 && (
            <p className="px-4 py-4 text-center text-libelle text-texte-doux">
              Aucun nouveau dossier détecté. Choisissez-en un ci-dessous.
            </p>
          )}
          {detection.etat === 'pret' && detection.dossiers.length > 0 && (
            // Six lignes visibles, les suivantes défilent dans le bloc.
            <ul className="max-h-[360px] min-h-0 divide-y divide-bordure-ligne overflow-y-auto">
              {detection.dossiers.map((dossier) => (
                <li
                  key={dossier.chemin}
                  className="flex h-[60px] items-center gap-3 px-4 transition-colors duration-(--duree-etat) hover:bg-fond-survol"
                >
                  <FolderGit2
                    aria-hidden="true"
                    className="size-4 shrink-0 text-texte-pale"
                    strokeWidth={1.75}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-texte">{dossier.nom}</p>
                    <p
                      className="truncate font-mono text-petite text-texte-pale"
                      title={dossier.chemin}
                    >
                      {dossier.chemin}
                    </p>
                  </div>
                  <p className="shrink-0 text-right text-petite leading-tight text-texte-pale">
                    {compter(dossier.nombreSessions, 'conversation', 'conversations')}
                    {dossier.dernierUsage && (
                      <>
                        <br />
                        {dateRelative(dossier.dernierUsage, maintenant)}
                      </>
                    )}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Importer ${dossier.nom}`}
                    disabled={occupe}
                    onClick={() => importer(dossier.chemin)}
                  >
                    {importEnCours === dossier.chemin ? 'Import…' : 'Importer'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {erreur && (
          <p role="alert" className="flex items-start gap-2 text-libelle text-danger-texte">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {erreur}
          </p>
        )}
      </div>
      <DialogFooter className="justify-between">
        <p className="text-libelle text-texte-doux">Le dossier n&apos;est pas dans la liste ?</p>
        <Button variant="outline" disabled={occupe} onClick={() => importer()}>
          <FolderOpen strokeWidth={1.75} />
          Choisir un dossier…
        </Button>
      </DialogFooter>
    </>
  )
}
