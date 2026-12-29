import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import {
  COMMANDES_LANCEMENT_MAX,
  type CommandeLancement,
  type EtatLancement
} from '@shared/contrat'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/champs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { messageErreur } from '@renderer/lib/erreurs'

const VIDE: CommandeLancement = { nom: '', dossier: '', commande: '' }
const COLONNES = 'grid grid-cols-[1fr_1fr_1.6fr_2rem] items-center gap-2'

/** Les commandes que lance « Run » : trouvées dans le projet, ou écrites ici. */
export function DialogueLancement({
  etat,
  nomProjet,
  onFermer
}: {
  etat: EtatLancement
  nomProjet: string
  onFermer(): void
}): React.JSX.Element {
  const [lignes, setLignes] = useState(() =>
    (etat.commandes.length > 0 ? etat.commandes : [VIDE]).map((commande) => ({
      cle: crypto.randomUUID(),
      ...commande
    }))
  )
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function garder(commandes: CommandeLancement[]): Promise<void> {
    setEnCours(true)
    setErreur(null)
    try {
      await window.bureau.lancement.choisir(etat.projetId, commandes)
      onFermer()
    } catch (e) {
      setErreur(messageErreur(e))
      setEnCours(false)
    }
  }
  function soumettre(evenement: FormEvent): void {
    evenement.preventDefault()
    void garder(lignes.map(({ nom, dossier, commande }) => ({ nom, dossier, commande })))
  }

  const champ = (
    ligne: (typeof lignes)[number],
    cle: keyof CommandeLancement,
    libelle: string,
    exemple: string
  ): React.JSX.Element => (
    <Input
      aria-label={libelle}
      placeholder={exemple}
      value={ligne[cle]}
      spellCheck={false}
      onChange={(evenement) => {
        const valeur = evenement.target.value
        setLignes((actuelles) =>
          actuelles.map((autre) => (autre.cle === ligne.cle ? { ...autre, [cle]: valeur } : autre))
        )
      }}
    />
  )

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && onFermer()}>
      <DialogContent className="max-w-2xl">
        <form onSubmit={soumettre}>
          <DialogHeader>
            <DialogTitle>Lancer {nomProjet}</DialogTitle>
            <DialogDescription>
              {etat.choisies
                ? 'Run lance ces commandes ensemble, chacune dans son terminal.'
                : 'Run lance ce qui a été trouvé dans le projet. Corrigez si besoin : vos commandes seront gardées.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4">
            <div aria-hidden="true" className={`${COLONNES} text-petite text-texte-doux`}>
              <span>Nom</span>
              <span>Dossier</span>
              <span>Commande</span>
            </div>
            {lignes.map((ligne) => (
              <div key={ligne.cle} className={COLONNES}>
                {champ(ligne, 'nom', 'Nom', 'web')}
                {champ(ligne, 'dossier', 'Dossier', 'racine du projet')}
                {champ(ligne, 'commande', 'Commande', 'npm run dev')}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Retirer la commande ${ligne.nom}`}
                  onClick={() =>
                    setLignes((actuelles) => actuelles.filter(({ cle }) => cle !== ligne.cle))
                  }
                >
                  <Trash2 strokeWidth={1.75} />
                </Button>
              </div>
            ))}
            {lignes.length < COMMANDES_LANCEMENT_MAX && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() =>
                  setLignes((actuelles) => [...actuelles, { cle: crypto.randomUUID(), ...VIDE }])
                }
              >
                <Plus strokeWidth={1.75} />
                Ajouter une commande
              </Button>
            )}
            {erreur && <MessageErreur>{erreur}</MessageErreur>}
          </div>
          <DialogFooter>
            {etat.choisies && (
              <Button
                type="button"
                variant="ghost"
                disabled={enCours}
                onClick={() => void garder([])}
                className="mr-auto"
              >
                Revenir à la détection
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onFermer}>
              Annuler
            </Button>
            <Button type="submit" disabled={enCours}>
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
