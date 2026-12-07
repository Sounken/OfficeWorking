// Un identifiant de modèle Claude : « claude-opus-4-5-20251101 », « claude-3-5-sonnet-20241022 »,
// « claude-sonnet-5-5[1m] ». La famille est le seul mot ; la version la précède ou la suit ; la
// date (huit chiffres) et l'option entre crochets ne s'affichent pas.
const VERSION = String.raw`\d{1,2}(?:-\d{1,2})?`
const IDENTIFIANT = new RegExp(
  String.raw`^claude-(?:(${VERSION})-)?([a-z]+)(?:-(${VERSION}))?(?:-\d{8})?(?:\[.*\])?$`
)

/** Le nom d'un modèle tel qu'on le dit : « Opus 4.5 ». Un identifiant d'une autre forme
 *  s'affiche tel quel. */
export function nomModele(identifiant: string): string {
  const [, versionAvant, famille, versionApres] = IDENTIFIANT.exec(identifiant) ?? []
  if (famille === undefined) return identifiant
  const version = (versionApres ?? versionAvant)?.replace('-', '.')
  const nom = famille.charAt(0).toUpperCase() + famille.slice(1)
  return version === undefined ? nom : `${nom} ${version}`
}
