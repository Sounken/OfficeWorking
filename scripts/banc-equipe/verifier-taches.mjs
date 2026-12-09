// Prouve que les juges sont sains, sans consommer l'abonnement : au commit de départ ils
// échouent, au commit qui a réellement livré la demande ils passent.
//   node scripts/banc-equipe/verifier-taches.mjs [--taches a,b]

import { rmSync } from 'node:fs'
import { TACHES } from './taches.mjs'
import { clonerLeDepot, copierDependances, dossierNeuf } from './outils.mjs'
import { juger } from './juger.mjs'

const choisies = process.argv.includes('--taches')
  ? process.argv[process.argv.indexOf('--taches') + 1].split(',')
  : null
let saines = true
for (const tache of TACHES) {
  if (!tache.reference || (choisies && !choisies.includes(tache.id))) continue
  const verdicts = {}
  for (const [etat, commit] of [['depart', tache.depart.commit], ['reference', tache.reference]]) {
    const nom = `verification-${tache.id}-${etat}`
    const projet = dossierNeuf(nom, 'projet')
    rmSync(projet, { recursive: true, force: true })
    await clonerLeDepot(projet, commit)
    await copierDependances(projet)
    verdicts[etat] = await juger(tache, { projet, reponse: '', nom })
    console.log(`${tache.id} au ${etat} (${commit}) :`, JSON.stringify(verdicts[etat].juges))
    rmSync(dossierNeuf(nom), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  }
  // Au départ, types et tests du dépôt sont verts : seuls les juges propres à la tâche échouent.
  const departVert = verdicts.depart.juges.filter((juge) => juge.type === 'verts').every((juge) => juge.ok)
  const saine = !verdicts.depart.reussie && verdicts.reference.reussie && departVert
  saines &&= saine
  console.log(`${saine ? 'saine   ' : 'À REVOIR'} ${tache.id}`)
}
process.exitCode = saines ? 0 : 1
