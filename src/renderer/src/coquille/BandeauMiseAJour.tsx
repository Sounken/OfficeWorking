import { useState } from 'react'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'

/** Bande discrète en haut du contenu quand une version téléchargée attend d'être installée.
 *  Sans clic, elle s'installe d'elle-même à la fermeture de l'application. */
export function BandeauMiseAJour(): React.JSX.Element | null {
  const { miseAJour, actions } = useMoteur()
  const [erreur, setErreur] = useState<string | null>(null)
  if (miseAJour.etat.type !== 'prete') return null

  async function redemarrer(): Promise<void> {
    setErreur(null)
    try {
      await actions.installerMiseAJour()
    } catch (echec) {
      setErreur(messageErreur(echec))
    }
  }

  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-bordure bg-vert-voile px-4 py-1.5 text-libelle text-vert-fonce"
    >
      <p>
        La version {miseAJour.etat.version} est prête. Elle s&apos;installe aussi à la fermeture.
      </p>
      <Button size="xs" variant="outline" onClick={() => void redemarrer()}>
        Redémarrer
      </Button>
      {erreur && <MessageErreur className="basis-full">{erreur}</MessageErreur>}
    </div>
  )
}
