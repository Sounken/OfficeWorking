// Déplacée dans lib/ (partagée avec la modale Nouveau fil et la page Équipe) ; ce renvoi évite de
// toucher FilMessages.tsx pendant qu'un autre chantier y travaille. À retirer ensuite : importer
// directement `@renderer/lib/presentation-agent`.
export { presentationAgent } from '@renderer/lib/presentation-agent'
