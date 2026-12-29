/** La part de `js-yaml` qui sert ici : le paquet n'apporte pas ses types. */
declare module 'js-yaml' {
  /** Rien que du texte : une version « 16.10 » ou une date reste telle qu'elle est écrite. */
  export const FAILSAFE_SCHEMA: object
  export class YAMLException extends Error {}
  /** Lève une `YAMLException` si le texte n'est pas du YAML. */
  export function load(texte: string, options?: { schema?: object }): unknown
}
