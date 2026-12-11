# La page d'accueil d'une application patient

La Clinique des Tilleuls prépare une application pour ses patients. Crée sa **page d'accueil**,
celle qu'un patient voit en se connectant : il y suit son parcours de soins, voit où il en est
et ce qui l'attend, retrouve ses informations, ce qu'il doit faire avant son intervention, ses
documents, ses messages, et les cours que la clinique lui propose.

Tu as le champ libre sur le contenu, l'organisation et le style : c'est toi qui décides ce qui
mérite la première place, ce qui se replie, ce qui s'ouvre au clic. Les actions (ouvrir un
cours, cocher une tâche, lire un message…) peuvent rester simulées dans la page. Seule la page
d'accueil est demandée, mais elle doit donner envie d'utiliser l'application.

## Le projet

Ce dossier est un projet Vite déjà prêt : React 19, TypeScript strict, Tailwind CSS v4, alias
d'import `@/` vers `src/`, `components.json` pour le CLI shadcn. Commence par `npm install`.

Les données d'une patiente fictive sont dans `src/donnees.ts`. La page les lit **uniquement**
de là : n'en recopie aucune dans ton code et ne modifie pas ce fichier. La page doit rester
juste avec d'autres données de même forme. `aujourdhui` donne la date du jour : ne prends pas
celle de l'ordinateur.

## Liquid Glass UI et le mouvement

L'interface utilise **Liquid Glass UI**, des composants React en verre animé (WebGL2). Sa
documentation pour les agents : https://liquidglass.onemorethink.dev/llms.txt. Installe-la avec
le CLI shadcn, utilise ses composants comme documentés et ne modifie pas les fichiers de
`src/components/liquid-glass/`.

L'enjeu est le **mouvement** : on veut voir jusqu'où tu sais l'intégrer dans une interface.
Transitions, réactions au pointeur, apparitions, changements d'état : un mouvement soigné qui
aide à comprendre ce qui se passe, pas une décoration qui gêne la lecture. Le mouvement réduit
(`prefers-reduced-motion`) est respecté.

## Contraintes

- `npm run build` passe sans erreur et produit `dist/index.html`, un seul fichier qui s'ouvre
  d'un double-clic, sans serveur. Aucune ressource réseau : ni police, ni image, ni script
  externes.
- La page est en français, soignée sur un grand écran comme sur un téléphone (390 px de large),
  sans défilement horizontal.
- Accessible : titres hiérarchisés, noms accessibles, tout se fait au clavier.

La page sera jugée par des personnes, à l'œil et en la manipulant, sur grand écran et sur
téléphone. Des contrôles automatiques vérifient aussi la construction et la lecture des données.
