import { useId, useState } from 'react'
import { SEUIL_ALERTE_MAX, SEUIL_ALERTE_MIN } from '@shared/alerte-consommation'
import { AideChamp, Checkbox, Input, Label } from '@renderer/components/ui/champs'
import { useMoteur } from '@renderer/moteur/contexte'
import { BlocFormulaire } from './BlocFormulaire'

/** Alerte de consommation et notifications Windows. Le seuil reste du texte pendant la saisie :
 *  un champ vidé pour retaper n'est pas 0. */
export function BlocAlertes({ rang }: { rang: number }): React.JSX.Element {
  const { reglages, actions } = useMoteur()
  const [alerteActive, setAlerteActive] = useState(reglages.alerteConsommationActive)
  const [seuil, setSeuil] = useState(String(reglages.alerteConsommationSeuil))
  const [notifications, setNotifications] = useState(reglages.notificationsActives)
  const id = useId()

  return (
    <BlocFormulaire
      idTitre={`${id}-titre`}
      titre="Alertes et notifications"
      rang={rang}
      modifie={
        alerteActive !== reglages.alerteConsommationActive ||
        seuil.trim() !== String(reglages.alerteConsommationSeuil) ||
        notifications !== reglages.notificationsActives
      }
      onEnregistrer={async () => {
        const retenus = await actions.ecrireReglages({
          ...reglages,
          alerteConsommationActive: alerteActive,
          // Un champ vide donne 0 : le moteur le refuse en disant la borne.
          alerteConsommationSeuil: Number(seuil),
          notificationsActives: notifications
        })
        setAlerteActive(retenus.alerteConsommationActive)
        setSeuil(String(retenus.alerteConsommationSeuil))
        setNotifications(retenus.notificationsActives)
      }}
    >
      <div className="space-y-2">
        <div className="flex items-center gap-2.5">
          <Checkbox
            id={`${id}-alerte`}
            checked={alerteActive}
            onCheckedChange={(coche) => setAlerteActive(coche === true)}
            aria-describedby={`${id}-alerte-aide`}
          />
          <Label htmlFor={`${id}-alerte`}>
            Me prévenir quand la limite des 5 heures se remplit
          </Label>
        </div>
        <div className="flex items-center gap-2 pl-[28px]">
          <Label htmlFor={`${id}-seuil`} className="font-normal text-texte-doux">
            À partir de
          </Label>
          <Input
            id={`${id}-seuil`}
            type="number"
            inputMode="numeric"
            min={SEUIL_ALERTE_MIN}
            max={SEUIL_ALERTE_MAX}
            step={1}
            value={seuil}
            disabled={!alerteActive}
            onChange={(e) => setSeuil(e.target.value)}
            className="w-20 tabular-nums"
          />
          <span className="text-libelle text-texte-doux">%</span>
        </div>
        <AideChamp id={`${id}-alerte-aide`} className="pl-[28px]">
          Un bandeau s&apos;affiche en haut de l&apos;écran tant que le seuil est dépassé. De{' '}
          {SEUIL_ALERTE_MIN} à {SEUIL_ALERTE_MAX} %. L&apos;abonnement ne communique cette part
          qu&apos;au fil des tours.
        </AideChamp>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2.5">
          <Checkbox
            id={`${id}-notifications`}
            checked={notifications}
            onCheckedChange={(coche) => setNotifications(coche === true)}
            aria-describedby={`${id}-notifications-aide`}
          />
          <Label htmlFor={`${id}-notifications`}>Notifications Windows</Label>
        </div>
        <AideChamp id={`${id}-notifications-aide`} className="pl-[28px]">
          Une notification quand le chef d&apos;équipe a besoin de vous ou a tout terminé,
          qu&apos;un agent attend votre accord, ou que le seuil ci-dessus est franchi. Elle ne dit
          jamais ce qui s&apos;est dit, et n&apos;apparaît pas quand cette fenêtre est au premier
          plan. Si Windows ou le logiciel de sécurité du poste les bloque, rien ne s&apos;affiche.
        </AideChamp>
      </div>
    </BlocFormulaire>
  )
}
