// Rejuge une tâche déjà menée, sans rappeler d'agent : quand un juge a échoué pour une raison
// étrangère au travail rendu (un test instable sur un poste chargé). Le premier jugement est
// gardé dans l'entrée (`jugementPrecedent`).
//   node scripts/banc-equipe/rejuger.mjs <variante> <passe> <tâche>

import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tacheParId } from './taches.mjs'
import { DOSSIER_DU_BANC, copierDependances } from './outils.mjs'
import { juger } from './juger.mjs'
import { ajouterResultat, lireResultats } from './resultats.mjs'

const [variante, passe, tacheId] = process.argv.slice(2)
const tache = tacheParId(tacheId)
const resultat = lireResultats().find(
  (r) => r.variante === variante && r.passe === Number(passe) && r.tache === tacheId
)
if (!resultat) throw new Error('Aucun résultat à rejuger pour cette variante, cette passe et cette tâche.')
const projet = join(DOSSIER_DU_BANC, resultat.dossier, 'projet')
if (!existsSync(projet)) throw new Error(`La copie de travail n'existe plus : ${projet}`)
if (tache.depart.commit) await copierDependances(projet)
const jugement = await juger(tache, { projet, reponse: resultat.reponse, nom: `${variante}-p${passe}-${tacheId}` })
rmSync(join(projet, 'node_modules'), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
ajouterResultat({
  ...resultat,
  reussie: jugement.reussie,
  juges: jugement.juges,
  jugementPrecedent: { reussie: resultat.reussie, juges: resultat.juges }
})
console.log(`${variante} p${passe} ${tacheId} : ${jugement.reussie ? 'réussie' : 'échouée'}`, JSON.stringify(jugement.juges))
