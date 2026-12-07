// Une vraie séance : un agent au travail dans le dossier jetable, par le Claude Agent SDK,
// réglé comme src/main/seance/seance.ts règle un agent de l'application au profil « travail ».

import { resolve, sep } from 'node:path'
import { query } from '@anthropic-ai/claude-agent-sdk'

/** Les règles et les garde-fous du poste se chargent : c'est ce qui fait le coût réel. */
const REGLAGES_DU_POSTE = ['user', 'project', 'local']
const MS_PAR_MINUTE = 60 * 1000

function cadre(dossier) {
  return [
    'Séance de mesure d’un banc de comparaison.',
    `Tu travailles uniquement dans le dossier ${dossier} : n’en lis ni n’en modifie aucun autre.`,
    'Ni commit ni branche, ni coffre de notes, ni Planka, ni revue de code, ni capture d’écran.',
    'Personne ne répondra à une question : décide seul.',
    'Quand le travail est fini, dis « Terminé » et résume-le en deux lignes.'
  ].join('\n')
}

const OUTILS_D_ECRITURE = new Set(['Write', 'Edit', 'NotebookEdit'])

/** Rien ne doit attendre une réponse, mais une écriture de fichier reste dans le dossier
 *  jetable. Les commandes, elles, restent tenues par les garde-fous du poste, chargés avec ses
 *  règles : ce banc ne se lance que sur des tâches écrites par nous. */
export function arbitre(dossier) {
  // Windows ne distingue pas la casse des chemins.
  const racine = (resolve(dossier) + sep).toLowerCase()
  return async (outil, entree) => {
    if (OUTILS_D_ECRITURE.has(outil)) {
      const chemin = entree.file_path ?? entree.notebook_path
      const dedans =
        typeof chemin === 'string' &&
        (resolve(dossier, chemin) + sep).toLowerCase().startsWith(racine)
      if (!dedans) {
        return { behavior: 'deny', message: 'Écriture refusée : hors du dossier de la séance.' }
      }
    }
    return { behavior: 'allow', updatedInput: entree }
  }
}

/** L'environnement du poste, sans la marque d'une session Claude Code : le banc se lance
 *  souvent depuis un terminal de Claude Code, l'application jamais. */
function environnement() {
  const copie = { ...process.env }
  delete copie.CLAUDECODE
  return copie
}

function jetonsParModele(modelUsage) {
  return Object.fromEntries(
    Object.entries(modelUsage).map(([modele, usage]) => [
      modele,
      {
        entree: usage.inputTokens,
        sortie: usage.outputTokens,
        lectureCache: usage.cacheReadInputTokens,
        ecritureCache: usage.cacheCreationInputTokens,
        coutUsd: usage.costUSD
      }
    ])
  )
}

function issueDuResultat(resultat) {
  if (resultat.subtype === 'success' && !resultat.is_error)
    return { issue: 'terminee', erreur: null }
  if (resultat.subtype === 'error_max_turns') return { issue: 'plafond_etapes', erreur: null }
  const detail = resultat.subtype === 'success' ? resultat.result : resultat.errors.join(' ; ')
  return { issue: 'erreur', erreur: `Claude Code a signalé une erreur : ${detail}` }
}

/**
 * Mène la séance et rend ce qu'elle a coûté. Une séance arrêtée par le délai est un résultat
 * (le réglage n'a pas fini à temps) ; toute autre panne du SDK remonte en exception.
 */
export async function mesurerSeance({ consigne, dossier, reglage, etapesMax, minutesMax }) {
  const releves = []
  const arret = new AbortController()
  const minuterie = setTimeout(() => arret.abort(), minutesMax * MS_PAR_MINUTE)
  const debut = new Date()
  let resultat = null
  try {
    const messages = query({
      prompt: consigne,
      options: {
        cwd: dossier,
        model: reglage.modele,
        effort: reglage.effort,
        settingSources: REGLAGES_DU_POSTE,
        systemPrompt: { type: 'preset', preset: 'claude_code', append: cadre(dossier) },
        permissionMode: 'default',
        strictMcpConfig: true,
        mcpServers: {},
        disallowedTools: ['AskUserQuestion'],
        canUseTool: arbitre(dossier),
        maxTurns: etapesMax,
        abortController: arret,
        env: environnement()
      }
    })
    for await (const message of messages) {
      if (message.type === 'rate_limit_event') {
        releves.push({ heure: new Date().toISOString(), info: message.rate_limit_info })
      } else if (message.type === 'result') {
        resultat = message
      }
    }
  } catch (erreur) {
    // Repli réel : l'arrêt au délai devient l'issue de la séance. Le reste est une anomalie.
    if (!arret.signal.aborted) throw erreur
  } finally {
    clearTimeout(minuterie)
  }
  const fin = new Date()
  const issue = resultat
    ? issueDuResultat(resultat)
    : arret.signal.aborted
      ? { issue: 'delai_depasse', erreur: `Séance arrêtée après ${minutesMax} minutes.` }
      : { issue: 'erreur', erreur: 'Claude Code s’est arrêté sans rendre de résultat.' }
  return {
    debut: debut.toISOString(),
    fin: fin.toISOString(),
    dureeMs: fin.getTime() - debut.getTime(),
    dureeApiMs: resultat?.duration_api_ms ?? null,
    etapes: resultat?.num_turns ?? null,
    coutUsd: resultat?.total_cost_usd ?? null,
    jetons: resultat ? jetonsParModele(resultat.modelUsage) : null,
    ...issue,
    releves
  }
}
