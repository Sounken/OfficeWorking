# OfficeWorking

Poste de pilotage d'une équipe d'agents Claude Code sur les projets locaux : discussions avec
chaque agent, salons entre agents, navigateur, terminal, tableau de bord.

## Installer

1. Installer Node 22 et Claude Code, puis se connecter une fois avec `claude` dans un terminal.
2. Pour appliquer les règles et les garde-fous de la clinique : cloner le dépôt `custom-agent`
   et lancer son script d'installation du poste. L'application s'y branche d'elle-même.
3. `npm install`, puis `npm run dev`.

Les identifiants des bases se saisissent dans l'application (Connexions) : ils sont chiffrés
par Windows et ne quittent pas le poste.
