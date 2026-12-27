# Diagnostiquer une erreur API sur Vercel

Le backend ajoute un `X-Request-Id` à chaque réponse. Pour retrouver les lignes
associées dans **Vercel → Deployments → Functions/Logs**, rechercher ce même ID.
Les journaux API indiquent la méthode, le chemin, le statut et la durée, sans
inclure les paramètres de requête, les cookies, les corps ou les clés.

Événements de diagnostic utiles :

- `Supabase configuration missing` : liste les noms manquants et des booléens de
  présence; aucune valeur n'est journalisée.
- `Supabase URL invalid` : l'URL configurée n'est pas une URL HTTP(S) valide.
- `Supabase network request failed` : panne de résolution, connexion ou réseau;
  l'hôte et la cause réseau sont journalisés, jamais la clé.
- `Supabase PostgREST request failed` : `upstreamStatus`, `supabaseCode`,
  `supabaseMessage` et `supabaseHint` identifient une erreur de schéma, de droits,
  ou de requête.
- `Async controller failed` / `Producer controller failed` : contrôleur, route,
  statut et erreur originale sont associés au même ID.
- `API request completed` : statut HTTP effectivement retourné et durée.

Les variables backend attendues sont `SUPABASE_URL` et soit
`SUPABASE_SECRET_KEY`, soit `SUPABASE_SERVICE_ROLE_KEY`. Si l'une manque,
l'API renvoie maintenant `503` avec `code: SUPABASE_CONFIG_MISSING` et un ID de
requête au lieu d'une erreur 500 ambiguë.
