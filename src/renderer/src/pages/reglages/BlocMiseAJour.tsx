import { useState } from 'react'
import type { EtatMiseAJour } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'

function decrire(etat: EtatMiseAJour): string {
  switch (etat.type) {
    case 'inactive':
      return 'Les mises à jour automatiques ne sont pas actives dans cette version.'
    case 'a_jour':
      return 'Vous avez la dernière version.'
    case 'recherche':
      return 'Recherche en cours…'
    case 'telechargement':
      return `Téléchargement de la version ${etat.version} : ${etat.pourcentage} %.`
    case 'prete':
      return `La version ${etat.version} est prête : elle s'installe à la fermeture de l'application.`
    case 'impossible':
      return 'Impossible de vérifier les mises à jour pour le moment.'
  }
}

/** Version installée, état de la recherche de mises à jour, et recherche à la demande. */
export function BlocMiseAJour(): React.JSX.Element {
  const { miseAJour, actions } = useMoteur()
  const [erreur, setErreur] = useState<string | null>(null)
  const { etat } = miseAJour
  const occupe = etat.type === 'recherche' || etat.type === 'telechargement'

  async function rechercher(): Promise<void> {
    setErreur(null)
    try {
      await actions.rechercherMiseAJour()
    } catch (echec) {
      setErreur(messageErreur(echec))
    }
  }

  return (
    <section
      aria-labelledby="titre-mise-a-jour"
      className="cascade-page flex flex-col gap-3 rounded-lg border border-bordure bg-surface px-5 pt-4 pb-5"
    >
      <h2
        id="titre-mise-a-jour"
        className="text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
      >
        Mises à jour
      </h2>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-texte">
            Version installée : <span className="tabular-nums">{miseAJour.versionActuelle}</span>
          </p>
          <p role="status" className="text-texte-doux">
            {decrire(etat)}
          </p>
        </div>
        {etat.type !== 'inactive' && (
          <Button
            variant="outline"
            disabled={occupe || etat.type === 'prete'}
            onClick={() => void rechercher()}
          >
            Rechercher
          </Button>
        )}
      </div>
      {erreur && (
        <p role="alert" className="text-libelle text-danger-texte">
          {erreur}
        </p>
      )}
    </section>
  )
}
