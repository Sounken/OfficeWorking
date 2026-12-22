import { useEffect, useState } from 'react'
import type {
  CalendrierContributions,
  EtatMachine,
  Quota,
  SyntheseConsommation,
  SyntheseEfficacite
} from '@shared/contrat'
import { useMaintenant } from '@renderer/lib/dates'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'

/** Ce qu'un bloc sait d'une lecture du moteur. Les données restent affichées pendant une
 *  relecture : un tour compté ne fait pas clignoter le tableau de bord. */
export interface Lecture<T> {
  donnees: T | null
  /** Échec de la dernière lecture, en une phrase ; `null` si elle a réussi. */
  erreur: string | null
  reessayer(): void
}

/** Relit `lire` (une fonction stable, déclarée hors composant) à chaque changement de `cle`, en ignorant une réponse dépassée par une
 *  requête plus récente ou arrivée après la destruction du composant. */
function useLecture<T>(lire: () => Promise<T>, cle: string): Lecture<T> {
  const [resultat, setResultat] = useState<{ donnees: T | null; erreur: string | null }>({
    donnees: null,
    erreur: null
  })
  const [tentative, setTentative] = useState(0)

  useEffect(() => {
    let actif = true
    lire().then(
      (donnees) => {
        if (actif) setResultat({ donnees, erreur: null })
      },
      (erreur: unknown) => {
        if (actif) setResultat((avant) => ({ ...avant, erreur: messageErreur(erreur) }))
      }
    )
    return () => {
      actif = false
    }
  }, [lire, cle, tentative])

  return { ...resultat, reessayer: () => setTentative((n) => n + 1) }
}

/** Clé qui change à chaque tour compté et à minuit : « aujourd'hui » change alors de sens. */
function useCleConsommation(): string {
  const { versionConsommation } = useMoteur()
  const jour = new Date(useMaintenant()).toDateString()
  return `${versionConsommation}|${jour}`
}

const lireConsommation = (): Promise<SyntheseConsommation> =>
  window.bureau.tableauDeBord.consommation()
const lireEfficacite = (): Promise<SyntheseEfficacite> => window.bureau.tableauDeBord.efficacite()

/** Relue à chaque tour ou mission mesuré, et à minuit : la fenêtre de sept jours glisse. */
export function useEfficacite(): Lecture<SyntheseEfficacite> {
  const { versionDurees } = useMoteur()
  const jour = new Date(useMaintenant()).toDateString()
  return useLecture(lireEfficacite, `${versionDurees}|${jour}`)
}
const lireQuotas = (): Promise<Quota[]> => window.bureau.tableauDeBord.quotas()

const lireContributions = (): Promise<CalendrierContributions> =>
  window.bureau.tableauDeBord.contributions()

/** Relu à chaque tour fini, à chaque projet importé ou retiré, et à minuit. Pas à chaque
 *  consommation d'un tour en cours : la lecture relance Git sur chaque projet. Un commit fait
 *  hors de l'application se voit à la lecture suivante. */
export function useContributions(): Lecture<CalendrierContributions> {
  const { versionDurees, projets } = useMoteur()
  const jour = new Date(useMaintenant()).toDateString()
  const cleProjets = projets.map((projet) => projet.id).join(',')
  return useLecture(lireContributions, `${versionDurees}|${jour}|${cleProjets}`)
}

export function useConsommation(): Lecture<SyntheseConsommation> {
  return useLecture(lireConsommation, useCleConsommation())
}

/** Les limites de l'abonnement ; celles dont la remise à zéro est passée sont retirées sans
 *  attendre la prochaine lecture, puisqu'elles ne disent plus rien de l'état présent. */
export function useQuotas(): Lecture<Quota[]> {
  const maintenant = useMaintenant()
  const lecture = useLecture(lireQuotas, useCleConsommation())
  const enVigueur = lecture.donnees?.filter(
    ({ remiseAZero }) => remiseAZero === null || Date.parse(remiseAZero) > maintenant
  )
  return { ...lecture, donnees: enVigueur ?? null }
}

const INTERVALLE_MACHINE_MS = 5000

/** L'état du poste, relu toutes les quelques secondes tant que le composant est affiché et
 *  que la fenêtre est visible. */
export function useMachine(): Lecture<EtatMachine> {
  const [resultat, setResultat] = useState<{
    donnees: EtatMachine | null
    erreur: string | null
  }>({ donnees: null, erreur: null })
  const [tentative, setTentative] = useState(0)

  useEffect(() => {
    let actif = true
    let derniereRequete = 0
    let minuterie: ReturnType<typeof setInterval> | undefined

    function lire(): void {
      const jeton = ++derniereRequete
      window.bureau.tableauDeBord.machine().then(
        (donnees) => {
          if (actif && jeton === derniereRequete) setResultat({ donnees, erreur: null })
        },
        (erreur: unknown) => {
          if (actif && jeton === derniereRequete) {
            setResultat((avant) => ({ ...avant, erreur: messageErreur(erreur) }))
          }
        }
      )
    }

    function suivreVisibilite(): void {
      clearInterval(minuterie)
      minuterie = undefined
      if (document.visibilityState !== 'visible') return
      lire()
      minuterie = setInterval(lire, INTERVALLE_MACHINE_MS)
    }

    suivreVisibilite()
    document.addEventListener('visibilitychange', suivreVisibilite)
    return () => {
      actif = false
      clearInterval(minuterie)
      document.removeEventListener('visibilitychange', suivreVisibilite)
    }
  }, [tentative])

  return { ...resultat, reessayer: () => setTentative((n) => n + 1) }
}
