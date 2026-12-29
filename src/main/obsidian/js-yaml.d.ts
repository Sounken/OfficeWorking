/** La part de `js-yaml` qui sert ici : le paquet n'apporte pas ses types. */
declare module 'js-yaml' {
  /** Sans les dates : une date d'en-tête reste le texte écrit dans la note. */
  export const JSON_SCHEMA: object
  export class YAMLException extends Error {}
  /** Lève une `YAMLException` si le texte n'est pas du YAML. */
  export function load(texte: string, options?: { schema?: object }): unknown
}
