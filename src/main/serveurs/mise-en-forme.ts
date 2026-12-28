import type { ResultatCommande } from './ssh'

/** Ce que l'agent lit après une commande. */
export function mettreEnFormeCommande(resultat: ResultatCommande): string {
  const { sortie, erreurs, codeRetour, arret } = resultat
  const parties = [enTete(arret, codeRetour)]
  if (sortie.trim() !== '') parties.push(`Sortie :\n${sortie.trimEnd()}`)
  if (erreurs.trim() !== '') parties.push(`Sortie d'erreur :\n${erreurs.trimEnd()}`)
  if (parties.length === 1) parties.push("La commande n'a rien affiché.")
  return parties.join('\n\n')
}

function enTete(arret: ResultatCommande['arret'], codeRetour: number | null): string {
  if (arret !== null) {
    const cause = arret === 'delai' ? 'Délai dépassé' : 'Tour arrêté'
    return `${cause} : l'arrêt de la commande a été demandé, mais elle continue peut-être sur le serveur.`
  }
  return codeRetour === null
    ? 'Commande arrêtée par un signal, sans code de retour.'
    : `Code de retour : ${codeRetour}`
}
