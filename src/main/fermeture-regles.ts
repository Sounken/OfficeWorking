/** Ce que fermer l'application ferait perdre, en une ou deux phrases ; `null` si rien. */
export function phraseDeFermeture(travaux: { tours: number; messages: number }): string | null {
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
  return phrases.length > 0 ? phrases.join('\n') : null
}
