import { partCinqHeures, seuilFranchi } from '@shared/alerte-consommation'
import type { Quota } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { notifierSeuilConsommation } from '../notifications/notifications'
import { lireReglages } from '../reglages/reglages'
import {
  analyserQuotas,
  fusionnerQuotas,
  quotasEnregistres,
  quotasEnVigueur
} from './analyse-quotas'

// Claude Code ne communique les quotas qu'au fil des tours : le dernier état connu est gardé
// dans `quotas.json` pour que l'interface ait quelque chose à montrer dès le lancement.

const FICHIER_QUOTAS = 'quotas.json'

/** `null` tant que le fichier n'a pas été relu : la lecture attend le premier besoin, après
 *  le démarrage d'Electron qui donne le dossier de l'utilisateur. */
let connus: Quota[] | null = null

function quotasMemorises(): Quota[] {
  connus ??= quotasEnregistres(lireJson<unknown>(cheminDonnees(FICHIER_QUOTAS), []))
  return connus
}

/** Reçoit tel quel le champ `rate_limit_info` d'un message `rate_limit_event` du SDK, et
 *  prévient l'interface : la jauge avance pendant le tour, sans attendre qu'il soit compté. */
export function noterQuota(info: unknown): void {
  const releves = analyserQuotas(info)
  if (releves.length === 0) return
  const avant = partCinqHeures(quotasConnus())
  connus = fusionnerQuotas(quotasMemorises(), releves)
  ecrireJson(cheminDonnees(FICHIER_QUOTAS), connus)
  diffuser({ type: 'consommation_modifiee' })
  prevenirSiSeuilFranchi(avant)
}

/** Une notification Windows au passage du seuil d'alerte ; l'interface, elle, affiche l'alerte
 *  tant que le seuil est dépassé. */
function prevenirSiSeuilFranchi(avant: number | null): void {
  const { alerteConsommationActive, alerteConsommationSeuil } = lireReglages()
  const apres = partCinqHeures(quotasConnus())
  if (seuilFranchi(avant, apres, alerteConsommationActive, alerteConsommationSeuil)) {
    notifierSeuilConsommation()
  }
}

export function quotasConnus(): Quota[] {
  return quotasEnVigueur(quotasMemorises(), new Date())
}
