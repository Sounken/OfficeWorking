import {
  query,
  type CanUseTool,
  type HookCallback,
  type Options,
  type Query,
  type SDKAssistantMessageError,
  type SDKMessage
} from '@anthropic-ai/claude-agent-sdk'
import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import { join } from 'path'
import type { Action, ContexteFil, EtatAction } from '@shared/contrat'
import { demanderAccord, type ContexteAccord, type ObjetAccord } from '../accords/accords'
import { refusCheminReseau } from '../accords/chemin-reseau'
import { refusConfigClaude, type ConfigClaude } from '../accords/config-claude'
import { refusDossierDeDonnees, type DossierDeDonnees } from '../accords/dossier-donnees'
import { refusGardeFous } from '../accords/garde-fous'
import { ACCES_GARDE_FOUS, lireGardeFousLocaux } from '../accords/garde-fous-acces'
import { motifSensible, OUTILS_HORS_APPLICATION } from '../accords/regles'
import { connaissancesDe } from '../equipe/connaissances'
import { occuper, type OccupationEnCours } from '../equipe/etats'
import { cheminDonnees, ecrireJson, lireJsonTolerant } from '../noyau/stockage'
import { lireReglages } from '../reglages/reglages'
import { toursEnCours, type TourConsomme } from '../tableau-de-bord/consommation'
import { enregistrerDureeTour, mesurerTour } from '../tableau-de-bord/durees'
import { noterQuota } from '../tableau-de-bord/quotas'
import { avecSortie, commandeDepuisEntree } from './commande'
import { composerConsignes } from './consignes'
import { environnementDeSeance, fenetreDuModele, jetonsDeLAppel } from './contexte'
import { partDuTour, type Cumul } from './cumul'
import { identifiantsLus } from './entree'
import { lignesChangees } from './lignes-changees'
import { outilsDuProfil } from './outils-integres'
import { detaillerAction, resumerAction } from './resume-action'
import type { DemandeTour, ResultatTour } from './types'
import { noterAppel, noterResultat, nouveauSuiviBoucle, type SuiviBoucle } from './boucle'

// Seul module qui parle au Claude Agent SDK. Un tour = une question posée à un agent dans
// une session Claude Code, jusqu'à sa réponse finale. Un tour qui a une entrée (`entree.ts`)
// reçoit aussi, pendant qu'il dure, les messages que l'utilisateur envoie maintenant.

/** Un modérateur décide en un ou deux appels d'outil : au-delà, il tourne en rond. */
const ETAPES_MAX_MODERATION = 6
/** Un résultat qui ne répond pas à tout (message remis alors que le tour concluait, séance
 *  reprise qui conclut d'abord un tour à elle) : si la suite n'a pas commencé dans ce délai, la
 *  séance s'achève sur ce résultat et ce qui n'a pas été lu revient en file. */
const ATTENTE_MAX_SUITE_MS = 60_000
/** Tour arrêté : délai laissé à Claude Code pour le conclure avant de couper la séance. */
const DELAI_ARRET_NET_MS = 5_000
/** Les règles et les garde-fous du poste (CLAUDE.md, hooks) s'appliquent à chaque séance. */
const REGLAGES_DU_POSTE: Options['settingSources'] = ['user', 'project', 'local']
const SEPARATEUR_DE_BLOCS = '\n\n'

const PHRASES_ERREUR: Partial<Record<SDKAssistantMessageError, string>> = {
  authentication_failed:
    "Claude Code n'est pas connecté sur ce poste : lance « claude » dans un terminal et connecte-toi.",
  oauth_org_not_allowed: "Ce compte Claude n'est pas autorisé pour cette organisation.",
  account_on_hold: 'Le compte Claude est suspendu.',
  billing_error: 'Le compte Claude refuse la demande pour une raison de facturation.',
  rate_limit:
    "La limite d'utilisation de l'abonnement Claude est atteinte : réessaie après sa remise à zéro.",
  overloaded: 'Le service Claude est surchargé : réessaie dans un instant.',
  model_not_found: "Le modèle de cet agent n'est pas disponible avec ce compte.",
  server_error: 'Le service Claude a répondu par une erreur : réessaie dans un instant.'
}

interface SuiviTour {
  interfaceAutorisee: boolean
  texte: string
  sessionClaudeId: string | null
  actions: Map<string, Action>
  /** Appels d'outil que l'utilisateur a refusés : leur action s'affiche « refusée ». */
  refuses: Set<string>
  erreurClaude: SDKAssistantMessageError | null
  /** Clé du tour dans `toursEnCours`, où sa consommation se voit avant sa fin. */
  cleConsommation: string
  /** Dernier appel au modèle de l'agent lui-même (pas d'un sous-agent) : la taille de son contexte. */
  dernierAppel: { modele: string; jetons: number } | null
  /** Commandes en échec relancées : de quoi prévenir d'une boucle. */
  boucle: SuiviBoucle
  /** Temps passé à attendre la réponse de l'utilisateur à une demande d'accord. */
  attenteAccordMs: number
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function fichierDesCumuls(): string {
  return cheminDonnees('cumuls-seances.json')
}

/** Enregistre ce que le tour a consommé, à partir du cumul annoncé pour la session. Le tour
 *  au journal remplace celui que `toursEnCours` montrait pendant qu'il durait. */
function compterLeTour(
  demande: DemandeTour,
  suivi: SuiviTour,
  sessionId: string,
  total: Cumul
): number {
  const cumuls = lireJsonTolerant<Record<string, Cumul>>(fichierDesCumuls(), {}).valeur
  const part = partDuTour(total, cumuls[sessionId] ?? null, demande.sessionClaudeId !== null)
  // La réponse de l'agent est déjà là : un fichier de compte qui ne s'écrit pas ne doit pas la
  // changer en erreur. Le tour suivant de la session compterait alors celui-ci une seconde fois.
  try {
    ecrireJson(fichierDesCumuls(), { ...cumuls, [sessionId]: total })
  } catch (erreur) {
    console.error('Cumul de la séance non enregistré', erreur)
  }
  const tour: TourConsomme = {
    date: new Date().toISOString(),
    agentId: demande.agent.id,
    projetId: demande.projet.id,
    filId: demande.filId,
    coutUsd: part.coutUsd,
    modeles: Object.entries(part.modeles).map(([modele, consommation]) => ({
      modele,
      ...consommation
    }))
  }
  try {
    toursEnCours.terminer(suivi.cleConsommation, tour)
  } catch (erreur) {
    console.error('Consommation du tour non enregistrée', erreur)
  }
  return part.coutUsd
}

/** Le dossier de données de l'application, et ce qui permet de le reconnaître dans une
 *  commande. `userData` vaut le dossier de remplacement quand il est donné (`index.ts`). */
function dossierDeDonnees(): DossierDeDonnees {
  return {
    chemin: app.getPath('userData'),
    appData: app.getPath('appData'),
    home: app.getPath('home')
  }
}

/** L'action sensible part en demande d'accord même si un réglage du poste l'autorisait
 *  d'avance : un hook passe avant les règles d'autorisation. Il voit aussi les lectures, que
 *  Claude Code autorise d'office sans passer par `arbitrer` : le refus du dossier de données
 *  se place donc ici, avec celui de la configuration de Claude Code (`config-claude.ts`) et les
 *  garde-fous repris des hooks du poste (`garde-fous.ts`). Un hook du poste qui couvre la même
 *  action s'ajoute à celui-ci : Claude Code retient le refus s'il y en a un. */
function garderLesActionsSensibles(demande: DemandeTour, suivi: SuiviTour): HookCallback {
  const dossier = dossierDeDonnees()
  const configClaude: ConfigClaude = {
    home: dossier.home,
    dossierConfig: process.env.CLAUDE_CONFIG_DIR ?? null
  }
  // Relue à chaque tour : une liste modifiée vaut dès le tour suivant.
  const gardeFous = lireGardeFousLocaux()
  // Un agent au travail a le web et les commandes : lui fermer les partages n'empêcherait rien.
  const lectureLocale = demande.profil !== 'travail'
  const permis = [demande.projet.chemin, ...demande.dossiersEnLecture]
  return async (entree) => {
    if (entree.hook_event_name !== 'PreToolUse' || !estObjet(entree.tool_input)) return {}
    const appel = { outil: entree.tool_name, entree: entree.tool_input }
    const refus =
      // En premier : les contrôles suivants résolvent le chemin, ce qui l'ouvrirait.
      (lectureLocale ? refusCheminReseau(appel, permis) : null) ??
      refusDossierDeDonnees(appel, dossier, entree.cwd) ??
      refusConfigClaude(appel, configClaude, entree.cwd) ??
      (await refusGardeFous(appel, gardeFous, entree.cwd, ACCES_GARDE_FOUS))
    if (refus) {
      return {
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'deny',
          permissionDecisionReason: refus
        }
      }
    }
    const sensible = motifSensible(appel, suivi.interfaceAutorisee)
    if (!sensible) return {}
    return {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: sensible.resume
      }
    }
  }
}

/** Décide de chaque appel d'outil que Claude Code soumet à accord. */
function arbitrer(demande: DemandeTour, suivi: SuiviTour): CanUseTool {
  const contexte: ContexteAccord = {
    agentId: demande.agent.id,
    projetId: demande.projet.id,
    filId: demande.filId,
    missionId: demande.missionId
  }
  return async (outil, entree, options) => {
    const autoriser = { behavior: 'allow', updatedInput: entree } as const
    const sensible = motifSensible({ outil, entree }, suivi.interfaceAutorisee)
    // Sans motif sensible, une raison donnée par Claude Code signale qu'une règle du poste a
    // soumis l'action à accord : elle suit le mode d'accord, comme les autres.
    const regleDuPoste: ObjetAccord | null = options.decisionReason
      ? {
          motif: 'regle_du_poste',
          resume: options.decisionReason,
          detail: detaillerAction(entree)
        }
      : null
    const objet: ObjetAccord | null =
      sensible ??
      regleDuPoste ??
      (lireReglages().modeAccord === 'demander'
        ? {
            motif: 'regle_du_poste',
            resume: resumerAction(outil, entree, demande.projet.chemin),
            detail: detaillerAction(entree)
          }
        : null)
    if (!objet) return autoriser

    const demandeeLe = Date.now()
    let reponse: Awaited<ReturnType<typeof demanderAccord>>
    try {
      reponse = await demanderAccord(contexte, objet, options.signal)
    } finally {
      suivi.attenteAccordMs += Date.now() - demandeeLe
    }
    if (reponse === 'refuser') {
      suivi.refuses.add(options.toolUseID)
      return {
        behavior: 'deny',
        message: `L'utilisateur a refusé cette action (${objet.resume}). Ne la tente par aucun autre moyen : continue sans elle, ou dis ce qui reste bloqué.`
      }
    }
    if (reponse === 'autoriser_pour_le_tour') suivi.interfaceAutorisee = true
    return autoriser
  }
}

const refuserAvec =
  (message: string): CanUseTool =>
  async () => ({ behavior: 'deny', message })

const REFUS_DISCUSSION =
  "Cet outil n'est pas disponible dans une discussion : réponds avec ce que tu sais."
const REFUS_TRANSVERSE =
  "Tu ne lis que dans les dossiers des projets importés : donne le chemin complet d'un fichier ou d'un dossier de l'un d'eux."

/** Dans l'application installée, le code vit dans une archive d'où un exécutable ne se lance
 *  pas : celui de Claude Code en est sorti à l'empaquetage (`asarUnpack`), et on le désigne
 *  là. En développement, le SDK le trouve seul. */
function executableClaudeCode(): string | undefined {
  if (!app.isPackaged) return undefined
  return join(
    process.resourcesPath,
    'app.asar.unpacked',
    'node_modules',
    '@anthropic-ai',
    `claude-agent-sdk-${process.platform}-${process.arch}`,
    process.platform === 'win32' ? 'claude.exe' : 'claude'
  )
}

function optionsDuTour(demande: DemandeTour, suivi: SuiviTour, arret: AbortController): Options {
  const consignes = composerConsignes(
    demande.agent,
    demande.equipe,
    demande.profil,
    demande.consignesDuTour,
    connaissancesDe(demande.agent),
    // Lu à chaque tour, mais le texte n'atteint que les fils neufs : Claude Code enregistre le
    // prompt système au premier appel d'une conversation et le renvoie tel quel à chaque
    // reprise (`snapshot`, plus bas). Dans un fil en cours, l'agent garde l'ancienne consigne
    // jusqu'au compactage ; l'accord lui-même suit le mode réglé (hook et `arbitrer`).
    lireReglages().modeAccord
  )
  const executable = executableClaudeCode()
  const communes: Options = {
    cwd: demande.projet.chemin,
    // Dossiers de travail de plus (`--add-dir`) : Claude Code y autorise la lecture d'office,
    // sans passer par `arbitrer`, ce qu'un fichier hors du projet ne ferait pas ; une écriture
    // y reste soumise aux mêmes règles qu'ailleurs.
    additionalDirectories: [...demande.dossiersEnLecture],
    ...(executable ? { pathToClaudeCodeExecutable: executable } : {}),
    tools: outilsDuProfil(demande.profil, demande.agent),
    // Écrit pour chaque profil : un réglage du poste pourrait en fixer un plus large.
    permissionMode: 'default',
    model: demande.agent.modele,
    effort: demande.agent.effort,
    includePartialMessages: true,
    abortController: arret,
    // Compactage de la conversation vers 300 000 jetons, pour tous les profils.
    env: environnementDeSeance(process.env),
    // Seuls les outils de l'application : les connecteurs du compte n'ont rien à faire ici.
    strictMcpConfig: true,
    // Les skills du poste (plus de cinquante) pèsent près de 10 000 jetons à chaque séance neuve :
    // le chef d'équipe les garde toutes, car il relit et publie selon les règles du poste ; les
    // autres n'ont que celles de leur fiche.
    ...(demande.profil === 'transverse'
      ? { skills: [] }
      : demande.agent.estChef
        ? {}
        : { skills: demande.agent.skills }),
    mcpServers: demande.outils,
    allowedTools: Object.keys(demande.outils).map((serveur) => `mcp__${serveur}__*`),
    // L'agent pose ses questions dans sa réponse : le fil est la seule fenêtre de dialogue.
    disallowedTools: ['AskUserQuestion', ...OUTILS_HORS_APPLICATION],
    ...(demande.sessionClaudeId ? { resume: demande.sessionClaudeId } : {})
  }
  // `snapshot` est déjà le comportement par défaut du SDK ; écrit ici pour qu'il ne change pas
  // sans qu'on le voie. Il garde le cache d'un fil repris : un prompt système qui change en
  // cours de conversation ferait réécrire tout le contexte.
  const consignesClaudeCode = {
    type: 'preset',
    preset: 'claude_code',
    append: consignes,
    snapshot: true
  } as const

  switch (demande.profil) {
    case 'travail':
      return {
        ...communes,
        settingSources: REGLAGES_DU_POSTE,
        systemPrompt: consignesClaudeCode,
        hooks: { PreToolUse: [{ hooks: [garderLesActionsSensibles(demande, suivi)] }] },
        canUseTool: arbitrer(demande, suivi)
      }
    case 'discussion':
    case 'transverse':
      return {
        ...communes,
        settingSources: REGLAGES_DU_POSTE,
        systemPrompt: consignesClaudeCode,
        // Les lectures partent sans `canUseTool` : seul le hook peut refuser le dossier de données.
        hooks: { PreToolUse: [{ hooks: [garderLesActionsSensibles(demande, suivi)] }] },
        canUseTool: refuserAvec(
          demande.profil === 'transverse' ? REFUS_TRANSVERSE : REFUS_DISCUSSION
        )
      }
    case 'moderation':
      return {
        ...communes,
        settingSources: [],
        systemPrompt: consignes,
        maxTurns: ETAPES_MAX_MODERATION,
        canUseTool: refuserAvec(REFUS_DISCUSSION)
      }
  }
}

function noterAction(
  demande: DemandeTour,
  suivi: SuiviTour,
  id: string,
  changement: Pick<Action, 'etat'> & Partial<Action>
): void {
  const connue = suivi.actions.get(id)
  if (!connue && !changement.outil) return
  const action: Action = { id, outil: '', resume: '', ...connue, ...changement }
  suivi.actions.set(id, action)
  demande.surAction(action)
}

function suivreLeMessage(
  message: SDKMessage,
  demande: DemandeTour,
  suivi: SuiviTour,
  occupation: OccupationEnCours
): void {
  if (message.type === 'system' && message.subtype === 'init') {
    suivi.sessionClaudeId = message.session_id
    return
  }
  if (message.type === 'rate_limit_event') {
    noterQuota(message.rate_limit_info)
    return
  }
  // Le texte affiché est celui de l'agent lui-même, pas celui d'un sous-agent qu'il lance.
  if (message.type === 'stream_event' && message.parent_tool_use_id === null) {
    const evenement = message.event
    const debutDeTexte =
      evenement.type === 'content_block_start' && evenement.content_block.type === 'text'
    const ajout =
      debutDeTexte && suivi.texte !== '' && !suivi.texte.endsWith(SEPARATEUR_DE_BLOCS)
        ? SEPARATEUR_DE_BLOCS
        : evenement.type === 'content_block_delta' && evenement.delta.type === 'text_delta'
          ? evenement.delta.text
          : ''
    if (ajout === '') return
    suivi.texte += ajout
    demande.surTexte(ajout)
    return
  }
  if (message.type === 'assistant') {
    if (message.error) suivi.erreurClaude = message.error
    const jetons = jetonsDeLAppel(message.message.usage)
    toursEnCours.noterMessage(suivi.cleConsommation, message.message.id, {
      modele: message.message.model,
      jetons
    })
    if (message.parent_tool_use_id === null) {
      suivi.dernierAppel = { modele: message.message.model, jetons }
    }
    for (const bloc of message.message.content) {
      if (bloc.type !== 'tool_use' || !estObjet(bloc.input)) continue
      const resume = resumerAction(bloc.name, bloc.input, demande.projet.chemin)
      const commande = commandeDepuisEntree(bloc.name, bloc.input)
      noterAction(demande, suivi, bloc.id, {
        outil: bloc.name,
        resume,
        etat: 'en_cours',
        ...(commande ? { commande } : {})
      })
      noterAppel(suivi.boucle, bloc.id, bloc.name, bloc.input)
      occupation.preciser(resume)
    }
    return
  }
  if (message.type === 'user' && Array.isArray(message.message.content)) {
    const nombreDeResultats = message.message.content.filter(
      (bloc) => bloc.type === 'tool_result'
    ).length
    for (const bloc of message.message.content) {
      if (bloc.type !== 'tool_result') continue
      const etat: EtatAction = suivi.refuses.has(bloc.tool_use_id)
        ? 'refusee'
        : bloc.is_error
          ? 'en_erreur'
          : 'faite'
      // La sortie d'une commande est gardée, bornée, dans son action : on la relit dans le fil.
      const action = suivi.actions.get(bloc.tool_use_id)
      const commande = action?.commande
      // Le détail du résultat est joint au message, pas au bloc : il n'est sûr que s'il est seul.
      const lignes =
        action && etat === 'faite' && nombreDeResultats === 1
          ? lignesChangees(action.outil, message.tool_use_result)
          : null
      noterAction(demande, suivi, bloc.tool_use_id, {
        etat,
        ...(commande ? { commande: avecSortie(commande, bloc.content) } : {}),
        ...(lignes ? { lignes } : {})
      })
      const boucle = noterResultat(suivi.boucle, bloc.tool_use_id, bloc.is_error === true)
      if (boucle) demande.surBoucle?.(boucle)
    }
  }
}

function contexteDuTour(suivi: SuiviTour, fenetre: number | null): ContexteFil | null {
  return suivi.dernierAppel ? { jetons: suivi.dernierAppel.jetons, fenetre } : null
}

function totalAnnonce(message: Extract<SDKMessage, { type: 'result' }>): Cumul {
  return {
    coutUsd: message.total_cost_usd,
    modeles: Object.fromEntries(
      Object.entries(message.modelUsage).map(([modele, usage]) => [
        modele,
        {
          jetons:
            usage.inputTokens +
            usage.outputTokens +
            usage.cacheReadInputTokens +
            usage.cacheCreationInputTokens,
          coutUsd: usage.costUSD,
          // Gardé à côté de la somme : la part lue en cache et l'écriture de départ sont ce
          // qui explique le coût d'une séance.
          detail: {
            entree: usage.inputTokens,
            sortie: usage.outputTokens,
            lectureCache: usage.cacheReadInputTokens,
            ecritureCache: usage.cacheCreationInputTokens
          }
        }
      ])
    )
  }
}

function phraseDErreur(message: Extract<SDKMessage, { type: 'result' }>, suivi: SuiviTour): string {
  const connue = suivi.erreurClaude ? PHRASES_ERREUR[suivi.erreurClaude] : undefined
  if (connue) return connue
  if (message.subtype === 'error_max_turns')
    return "L'agent a atteint le nombre maximal d'étapes sans conclure."
  if (message.subtype !== 'success' && message.errors.length > 0)
    return `Le tour s'est arrêté sur une erreur : ${message.errors[0]}`
  return "Le tour s'est arrêté sur une erreur de Claude Code."
}

/** Pose une question à un agent et suit sa réponse jusqu'au bout.
 *  Un tour qui échoue ou qu'on interrompt est un résultat, pas une exception. */
export async function executerTour(demande: DemandeTour): Promise<ResultatTour> {
  const debut = Date.now()
  const suivi: SuiviTour = {
    interfaceAutorisee: demande.interfaceAutorisee,
    texte: '',
    sessionClaudeId: demande.sessionClaudeId,
    actions: new Map(),
    refuses: new Set(),
    erreurClaude: null,
    cleConsommation: randomUUID(),
    dernierAppel: null,
    boucle: nouveauSuiviBoucle(),
    attenteAccordMs: 0
  }
  toursEnCours.ouvrir(suivi.cleConsommation, {
    agentId: demande.agent.id,
    projetId: demande.projet.id,
    filId: demande.filId
  })
  const { entree } = demande
  const arret = new AbortController()
  /** La séance lancée ; avec une entrée, l'arrêt passe par elle (`arreterNet`). */
  let seance: Query | null = null
  let secours: ReturnType<typeof setTimeout> | null = null
  const arreter = (): void => {
    if (!seance || !entree) {
      arret.abort()
      return
    }
    entree.refuserLaSuite()
    // Si Claude Code ne conclut pas le tour arrêté, la séance est coupée comme sans entrée.
    secours = setTimeout(() => arret.abort(), DELAI_ARRET_NET_MS)
    arreterNet(seance).catch(() => arret.abort())
  }
  if (demande.signal.aborted) arret.abort()
  demande.signal.addEventListener('abort', arreter, { once: true })

  const occupation = occuper(
    demande.agent.id,
    // Le fil transverse est un tête-à-tête, pas une réunion.
    demande.profil === 'travail' || demande.profil === 'transverse' ? 'travaille' : 'en_reunion',
    demande.filId
  )
  let fenetre: number | null = null
  let rendu: ResultatTour | null = null
  const rendre = (resultat: Pick<ResultatTour, 'etat' | 'erreur' | 'coutUsd'>): ResultatTour => {
    rendu = {
      ...resultat,
      texte: suivi.texte,
      sessionClaudeId: suivi.sessionClaudeId,
      contexte: contexteDuTour(suivi, fenetre),
      duree: mesurerTour({
        debut,
        fin: Date.now(),
        attenteAccordMs: suivi.attenteAccordMs,
        enFileDepuis: demande.enFileDepuis ?? null
      })
    }
    return rendu
  }

  /** Dernier résultat annoncé : avec une entrée, la séance peut en annoncer plusieurs (voir
   *  `entree.ts`) ; chacun porte le cumul de la séance, le dernier fait foi. */
  let dernier: MessageResultat | null = null
  let garde: ReturnType<typeof setTimeout> | null = null
  const conclure = (message: MessageResultat): ResultatTour => {
    suivi.sessionClaudeId = message.session_id
    fenetre = fenetreDuModele(suivi.dernierAppel?.modele ?? null, message.modelUsage)
    const coutUsd = compterLeTour(demande, suivi, message.session_id, totalAnnonce(message))
    if (demande.signal.aborted) return rendre({ etat: 'interrompu', erreur: null, coutUsd })
    if (estReussi(message)) {
      if (suivi.texte === '') suivi.texte = message.result
      return rendre({ etat: 'termine', erreur: null, coutUsd })
    }
    return rendre({ etat: 'erreur', erreur: phraseDErreur(message, suivi), coutUsd })
  }

  try {
    const reponse = query({
      prompt: entree ? entree.flux(demande.texte) : demande.texte,
      options: optionsDuTour(demande, suivi, arret)
    })
    seance = reponse
    for await (const message of reponse) {
      const lecturesAvant = entree?.lectures ?? 0
      const lus = entree?.noterLus(identifiantsLus(message), message.type === 'result') ?? []
      for (const remiseId of lus) {
        // Ce qui suit dans la réponse vient après le message lu : un nouveau texte commence.
        suivi.texte = ''
        demande.surMessageLu?.(remiseId)
      }
      // Le tour attendu a commencé : il n'a plus de délai.
      if (garde && (entree?.lectures ?? 0) > lecturesAvant) {
        clearTimeout(garde)
        garde = null
      }
      if (message.type !== 'result') {
        suivreLeMessage(message, demande, suivi, occupation)
        continue
      }
      dernier = message
      // Ce résultat ne répond pas à tout : la question n'est pas lue (une séance reprise conclut
      // d'abord, sans rien dire de lu, l'avis d'une tâche de fond que la séance précédente a
      // laissée), ou un message remis trop tard pour ce tour en ouvre un de plus. On attend la
      // suite ; si rien ne commence, l'entrée se ferme et la séance s'achève sur ce résultat.
      if (entree?.enAttente && estReussi(message) && !demande.signal.aborted) {
        if (garde) clearTimeout(garde)
        garde = setTimeout(() => entree.fermer(), ATTENTE_MAX_SUITE_MS)
        continue
      }
      break
    }
    entree?.fermer()
    if (dernier) return conclure(dernier)
    return rendre({
      etat: 'erreur',
      erreur: "Claude Code s'est arrêté sans donner de réponse.",
      coutUsd: 0
    })
  } catch (erreur) {
    // Repli réel : l'échec de la séance devient un message lisible dans le fil. Une
    // interruption demandée sort aussi par ici, le SDK la signale par une exception.
    if (demande.signal.aborted) {
      // Un résultat déjà annoncé (message remis attendu) compte ce qu'il a consommé.
      if (dernier) return conclure(dernier)
      return rendre({ etat: 'interrompu', erreur: null, coutUsd: 0 })
    }
    console.error('Séance en échec', erreur)
    const detail = erreur instanceof Error ? erreur.message : String(erreur)
    return rendre({
      etat: 'erreur',
      erreur: `Claude Code n'a pas pu mener ce tour : ${detail}`,
      coutUsd: 0
    })
  } finally {
    if (garde) clearTimeout(garde)
    if (secours) clearTimeout(secours)
    // Plus rien n'est remis à un tour fini : la conduite reprend les messages non lus.
    entree?.fermer()
    // Sans effet quand le total a été annoncé ; sinon (interruption, panne), les jetons déjà
    // consommés restent au journal.
    toursEnCours.terminer(suivi.cleConsommation, null)
    demande.signal.removeEventListener('abort', arreter)
    occupation.liberer()
    noterLaDuree(demande, rendu)
  }
}

/** Arrête le tour net, comme Échap dans Claude Code : la réponse et l'outil en cours s'arrêtent,
 *  Claude Code conclut le tour par un résultat qui compte ce qu'il a consommé, et la séance
 *  reste reprenable. `cancelQueued` : un message remis que l'agent n'a pas encore lu n'ouvre
 *  pas de tour de plus, il revient en file. Le SDK prend cette option (sa demande de contrôle
 *  `SDKControlInterruptRequest.cancel_queued`) sans la déclarer dans le type de `interrupt`.
 *  Sans entrée en flux, `interrupt` n'existe pas : l'arrêt coupe la séance (`arret.abort`). */
function arreterNet(seance: Query): Promise<unknown> {
  const interrompre = seance.interrupt.bind(seance) as (options?: {
    cancelQueued?: boolean
  }) => Promise<unknown>
  return interrompre({ cancelQueued: true })
}

type MessageResultat = Extract<SDKMessage, { type: 'result' }>

function estReussi(
  message: MessageResultat
): message is Extract<MessageResultat, { subtype: 'success' }> {
  return message.subtype === 'success' && !message.is_error
}

/** Le journal des durées garde les tours de travail et de discussion ; une décision de
 *  modérateur, de quelques secondes, n'y apprendrait rien. */
function noterLaDuree(demande: DemandeTour, resultat: ResultatTour | null): void {
  if (!resultat || demande.profil === 'moderation') return
  enregistrerDureeTour({
    date: new Date().toISOString(),
    agentId: demande.agent.id,
    projetId: demande.projet.id,
    filId: demande.filId,
    missionId: demande.missionId,
    etat: resultat.etat,
    ...resultat.duree
  })
}
