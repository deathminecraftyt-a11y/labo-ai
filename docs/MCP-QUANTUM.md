# Branchement MCP Quantum et navigateur d'agent

État honnête : les agents affichés sont ceux du **demo gateway** d'Hermes3D
(données de démonstration, aucune vraie IA, aucun appel Internet par les agents).

## Architecture visée
- Frontend Next.js/PWA (Vercel) : espace de contrôle à gauche, monde virtuel à droite.
- Gateway temps réel (Render, `server/demo-gateway-adapter.js`) : protocole WebSocket
  compatible Hermes ; le frontend s'y connecte via `NEXT_PUBLIC_GATEWAY_URL=wss://…onrender.com`.
- Vrais agents : remplacer le demo gateway par un adaptateur qui parle au
  **Quantum MCP** (`https://quantum-mcp-nlox.vercel.app/mcp`, outil `ecosystem.guide`
  obligatoire avant tout autre outil, écritures sur approbation du contenu exact)
  et expose un navigateur d'agent avec accès Internet, pour observer réactions,
  décisions et usage réel des outils.

## Règles
- Aucune clé dans le code ou le dépôt ; secrets uniquement dans les variables
  d'environnement de l'hébergeur.
- Aucun faux succès : tant que l'adaptateur MCP n'est pas branché et prouvé,
  l'interface reste en mode démonstration étiqueté comme tel.
