/** Ce que fermer l'application ferait perdre, en une ou deux phrases ; `null` si rien. */
export function phraseDeFermeture(travaux: {
  tours: number
  messages: number
  terminauxDistants: number
  brouillons: number
}): string | null {
  const phrases: string[] = []
  if (travaux.tours === 1) {
    phrases.push('Un agent travaille encore : son travail sera interrompu.')
  } else if (travaux.tours > 1) {
    phrases.push(`${travaux.tours} tours d'agents sont en cours : ils seront interrompus.`)
  }
  if (travaux.messages === 1) {
    phrases.push("Un message en file n'est pas encore parti : il sera perdu.")
  } else if (travaux.messages > 1) {
    phrases.push(
      `${travaux.messages} messages en file ne sont pas encore partis : ils seront perdus.`
    )
  }
  if (travaux.terminauxDistants === 1) {
    phrases.push('Un terminal est ouvert sur un serveur : ce qui y tourne peut être coupé.')
  } else if (travaux.terminauxDistants > 1) {
    phrases.push(
      `${travaux.terminauxDistants} terminaux sont ouverts sur des serveurs : ce qui y tourne peut être coupé.`
    )
  }
  if (travaux.brouillons === 1) {
    phrases.push("Un fichier modifié n'est pas enregistré : ses changements seront perdus.")
  } else if (travaux.brouillons > 1) {
    phrases.push(
      `${travaux.brouillons} fichiers modifiés ne sont pas enregistrés : leurs changements seront perdus.`
    )
  }
  return phrases.length > 0 ? phrases.join('\n') : null
}
