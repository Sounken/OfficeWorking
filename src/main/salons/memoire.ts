import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'

// Ce que chaque salon retient d'un message de l'utilisateur à l'autre, par intervenant
// (modérateur compris) : sa session Claude Code, et le dernier message du fil qu'il a vu.
// Gardé hors de `fils.json` : l'interface n'en a pas l'usage.

export interface MemoireIntervenant {
  sessionClaudeId: string | null
  dernierVuId: string | null
}

type MemoireSalons = Record<string, Record<string, MemoireIntervenant>>

const INCONNU: MemoireIntervenant = { sessionClaudeId: null, dernierVuId: null }

function fichierSalons(): string {
  return cheminDonnees('salons.json')
}

export function memoireDe(filId: string, agentId: string): MemoireIntervenant {
  return lireJson<MemoireSalons>(fichierSalons(), {})[filId]?.[agentId] ?? INCONNU
}

export function retenirIntervenant(
  filId: string,
  agentId: string,
  memoire: MemoireIntervenant
): void {
  const salons = lireJson<MemoireSalons>(fichierSalons(), {})
  ecrireJson(fichierSalons(), { ...salons, [filId]: { ...salons[filId], [agentId]: memoire } })
}

export function oublierMemoire(filId: string): void {
  const salons = lireJson<MemoireSalons>(fichierSalons(), {})
  if (!(filId in salons)) return
  delete salons[filId]
  ecrireJson(fichierSalons(), salons)
}
