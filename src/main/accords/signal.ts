/** Le SDK type `extra` en `unknown` ; à l'exécution, le serveur MCP y passe le `signal` de
 *  l'appel, annulé quand Claude Code annule l'appel ou que la séance se ferme. */
export function signalDeLAppel(extra: unknown): AbortSignal {
  if (
    typeof extra === 'object' &&
    extra !== null &&
    'signal' in extra &&
    extra.signal instanceof AbortSignal
  ) {
    return extra.signal
  }
  return new AbortController().signal
}
