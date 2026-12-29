import { useEffect, useState } from 'react'
import type { EtatVueWeb, VueWeb } from '@shared/contrat'

/** L'état de la vue (adresse, chargement, appareil) ; `null` avant la première lecture. */
export function useVueWeb(projetId: string, vue: VueWeb): EtatVueWeb | null {
  const [etat, setEtat] = useState<EtatVueWeb | null>(null)
  useEffect(() => {
    let actif = true
    let annonce = false
    const desabonner = window.bureau.surEvenement((evenement) => {
      if (evenement.type !== 'vue_web_modifiee') return
      if (evenement.etat.projetId !== projetId || evenement.etat.vue !== vue) return
      annonce = true
      setEtat(evenement.etat)
    })
    void window.bureau.navigateur.etat(projetId, vue).then((lu) => {
      if (actif && !annonce) setEtat(lu)
    })
    return () => {
      actif = false
      desabonner()
    }
  }, [projetId, vue])
  return etat
}
