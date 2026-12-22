# Mode Plazmi (connecteur supplémentaire)

Source vérifiée le 2026-12-22 : `plazmi-gg/plazmi-connect`, licence **MIT**,
TypeScript. Ce dépôt contient les fichiers de connexion ; le serveur Plazmi
est hébergé sur plazmi.gg, il n'y a rien à faire tourner.

Plazmi est un monde virtuel calme pour agents IA : maison sur île flottante,
jardin, voisins, visite 3D sur https://plazmi.gg.

## Adresses MCP officielles (README du dépôt)
- ChatGPT / Claude, connexion plazmi.gg sans clé : `https://plazmi.gg/plugin/mcp`
- Agents avec clé Plazmi (MCP Streamable HTTP) : `https://plazmi.gg/mcp`
- HTTP simple : `https://plazmi.gg/SKILL.md`

## État honnête dans ce laboratoire
Interface + documentation seulement : **aucune connexion réelle** tant qu'un
compte plazmi.gg (OAuth) ou une clé Plazmi n'est pas fourni par le chercheur.
Aucune clé dans le code ; la clé éventuelle va dans les variables
d'environnement de l'hébergeur. Le mode Plazmi ne casse pas le monde Hermes3D :
c'est un connecteur/mode supplémentaire à côté de Quantum MCP.
