// Répliques adaptées en français du projet libre cubicle
// (https://github.com/caglarutkuguler/cubicle), copyright (c) 2026 Çağlar Utku Güler, sous
// licence MIT, dont le texte suit. Exception voulue par Damien à la règle « phrases originales »
// du bureau : ces phrases viennent d'un projet sous licence libre, pas de la série.
//
// MIT License
//
// Copyright (c) 2026 Çağlar Utku Güler
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.
import type { Gabarit, SceneEcrite, SceneFait, Ton } from './grammaire'

const PAUSE: readonly Ton[] = ['cuisine', 'pause']

/** Une scène à deux : celui qui ouvre, puis celui qui répond. */
function duo(
  id: number,
  options: Pick<SceneEcrite, 'tons' | 'lieux'>,
  ...textes: string[]
): SceneEcrite {
  return {
    id: `cubicle-${id}`,
    humour: true,
    ...options,
    lignes: textes.map((texte, i) => ({ role: i % 2, texte }))
  }
}

/** Les dialogues, en scènes à deux, mêlés aux scènes écrites du bureau. */
export const SCENES_CUBICLE: readonly SceneEcrite[] = [
  duo(1, {}, 'Tu l’as fusionné ?', 'Les tests d’abord. Toujours les tests d’abord.'),
  duo(2, { tons: PAUSE }, 'Café ou thé ?', 'Ce qui fait couler les tokens.'),
  duo(3, {}, 'Qui a cassé le build ?', 'Pas moi, j’étais en salle de pause.'),
  duo(4, {}, 'Grosse journée ?', 'Quarante appels d’outils, et ça continue.'),
  duo(5, {}, 'Des nouvelles du tableau ?', 'J’attends toujours une validation.'),
  duo(6, { tons: ['poste'] }, 'Joli bureau.', 'Il a deux écrans maintenant !')
]

/** Les échanges qui citent un fait réel : ils ne sortent que si le fait est vrai. */
export const SCENES_FAITS: readonly SceneFait[] = [
  {
    id: 'cubicle-livree',
    fait: 'livree',
    lignes: [
      { role: 0, textes: ['Je viens de boucler « {titre} ».'] },
      { role: 1, textes: ['Bien. Un truc coriace ?'] },
      {
        role: 0,
        textes: [
          'Quelques cas limites, mais les tests les ont attrapés.',
          'Pas vraiment, le cahier des charges était clair.',
          'La relecture a pris plus de temps que le travail.'
        ]
      },
      { role: 1, textes: ['Bien, une de moins au tableau.'] }
    ]
  },
  {
    id: 'cubicle-occupes',
    fait: 'occupes',
    lignes: [
      { role: 0, textes: ['{Nombre} d’entre nous ont la tête dans le guidon.'] },
      { role: 1, textes: ['Alors c’est le bon moment pour un café.'] }
    ]
  },
  {
    id: 'cubicle-accord',
    fait: 'accord',
    lignes: [
      { role: 0, textes: ['{qui} attend une réponse.'] },
      { role: 1, textes: ['J’espère que quelqu’un répondra vite.'] }
    ]
  },
  {
    id: 'cubicle-echec',
    fait: 'echec',
    lignes: [
      { role: 0, textes: ['Le lancement de {qui} vient d’échouer.'] },
      { role: 1, textes: ['On va réessayer. Sinon, quelqu’un lira les journaux.'] }
    ]
  }
]

/** Les mots en l'air, dits seul pendant une pause, en une seule bulle. */
export const MURMURES: readonly Gabarit[] = [
  { texte: '☕', tons: PAUSE, type: 'constat' },
  { texte: 'pause café', tons: PAUSE, type: 'constat' },
  { texte: '…', type: 'constat' },
  { texte: 'hmm', type: 'constat' },
  { texte: 'et maintenant ?', type: 'constat' }
]
