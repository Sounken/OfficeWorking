// Le métier d'un agent, déduit de l'intitulé de son rôle par mots clés. Une seule règle, partagée
// par le bureau (répliques, vocabulaire) et le canal (ton des annonces).

/** Les métiers du bureau : assez fins pour que chacun parle de ses propres objets. */
export const METIERS = [
  'dotnet',
  'react',
  'sql',
  'test',
  'securite',
  'redaction',
  'design',
  'reflexion',
  'chef',
  'moteur',
  'general'
] as const
export type Metier = (typeof METIERS)[number]

function simplifier(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Dans l'ordre : « designer d'interface » est du design avant d'être de l'interface. */
const METIER_PAR_MOT: readonly (readonly [RegExp, Metier])[] = [
  [/graphiste|designer|design\b/, 'design'],
  [/chef d.?equipe|chef de projet/, 'chef'],
  [/moteur|electron|\bnode\b/, 'moteur'],
  [/\.net|c#|dotnet|\bapi\b|back-?end/, 'dotnet'],
  [/react|typescript|front-?end|interface/, 'react'],
  [/sql|base de donnees|\bdba\b/, 'sql'],
  [/test/, 'test'],
  [/rssi|cyber|securite/, 'securite'],
  [/redact|documentat/, 'redaction'],
  [/reflexion|partenaire|strateg/, 'reflexion']
]

/** Le métier lu dans l'intitulé du rôle (« Développeuse React »), ou `null` si aucun mot clé ne
 *  le dit. */
export function metierDuRole(role: string | undefined): Metier | null {
  if (!role) return null
  const simple = simplifier(role)
  for (const [motif, metier] of METIER_PAR_MOT) if (motif.test(simple)) return metier
  return null
}

/** Les métiers du canal, plus larges : un ton d'annonce par famille. */
export const METIERS_CANAL = [
  'chef',
  'dev',
  'securite',
  'redaction',
  'donnees',
  'design',
  'test',
  'reflexion'
] as const
export type MetierCanal = (typeof METIERS_CANAL)[number]

const CANAL_DU_METIER: Record<Metier, MetierCanal | null> = {
  dotnet: 'dev',
  react: 'dev',
  moteur: 'dev',
  sql: 'donnees',
  test: 'test',
  securite: 'securite',
  redaction: 'redaction',
  design: 'design',
  reflexion: 'reflexion',
  chef: 'chef',
  general: null
}

/** Le métier du canal d'après le rôle ; `null` : l'agent n'a que les phrases communes. Le chef
 *  d'équipe est reconnu par son drapeau, quel que soit l'intitulé de son rôle. */
export function metierCanalDe(agent: { role: string; estChef?: boolean }): MetierCanal | null {
  if (agent.estChef) return 'chef'
  const metier = metierDuRole(agent.role)
  return metier === null ? null : CANAL_DU_METIER[metier]
}
