# Amélioration continue de l'IA — boucle honnête

Comme les grandes entreprises, mais sans faux entraînement prétendu :

1. **Observer** : monde virtuel, journal d'expériences (tâche, agent, variante A/B, statut, durée, outils MCP/Internet notés).
2. **Noter** : notation humaine pouce haut/bas + commentaire sur chaque action/réponse.
3. **Exporter** : jeu de données de feedback en JSONL, uniquement après consentement opt-in, téléchargement local, aucune donnée envoyée sans accord.
4. **Évaluer** : tableau de bord (réussite, temps, erreurs, approbation, usages d'outils) et comparaison A/B modèles/prompts.
5. **Améliorer** : ajuster prompt ou modèle à partir des échecs notés.
6. **Retester** : mêmes tâches, nouvelle variante, comparer les métriques.

Limite : aucun entraînement automatique n'a lieu dans le navigateur ; le JSONL
sert à l'évaluation et à un entraînement futur hors ligne, décidé par les chercheurs.
