# Lot 16 — Réduire l’exposition du health check et supprimer du rate limiter le store mort

Date : 6 décembre 2026  
Branche : `arena/9f150b80-rootproducts`

---

## 1. Constat

`GET /api/health` était une route publique, placée avant la protection CSRF,
qui divulguait notamment l’hôte Supabase, la présence et la longueur de clés,
la présence du secret JWT, l’environnement Node et les messages bruts des
échecs PostgREST. La réponse héritait en plus de la politique générique
`public, max-age=300, s-maxage=3600`.

`RateLimitMiddleware.ts` contenait aussi un store `Map` et un nettoyage par
`setInterval` qui ne sont raccordés à aucun limiteur. Ce store ne correspondait
pas à l’interface de store de `express-rate-limit` v8 et son timer pouvait
maintenir un processus ouvert sans servir au fonctionnement des limiteurs.
Enfin, un commentaire affirmait que `server.ts` configurait `trust proxy`, ce
qui était faux.

## 2. Livré

- `/api/health` répond désormais uniquement `200 {"status":"ok"}` et pose
  `Cache-Control: no-store`. C’est un contrôle de **liveness** : il ne prétend
  pas vérifier Supabase ni la disponibilité des dépendances.
- Le handler est isolé dans `backend/src/controllers/HealthController.ts` et
  couvert par `backend/src/tests/health.test.ts`.
- Suppression du `createStore()` non utilisé et de son `setInterval` ; les
  limiteurs déjà configurés continuent d’utiliser leur store par défaut
  `express-rate-limit`.
- Correction du commentaire : sans configuration `trust proxy`, Express ignore
  par défaut `X-Forwarded-For` et utilise l’adresse du pair réseau.

## 3. Vérifications

- Backend : `npx tsc --noEmit` — OK ; `npx jest --runInBand` — **21 suites,
  280 tests réussis**.
- Frontend (non modifié) : `npx tsc -p tsconfig.app.json --noEmit` — OK ;
  `npx eslint .` — 0 erreur, 11 avertissements préexistants ;
  `npx vitest run` — **28 fichiers, 401 tests réussis** ;
  `npx vite build` — OK.
- Le build signale des options esbuild dépréciées dans Vite ; les tests affichent
  également les avertissements de rendu déjà présents. Aucun n’a interrompu
  les vérifications.

## 4. Hors périmètre / limites

- La valeur de `trust proxy` reste volontairement **non configurée**. Elle dépend
  du nombre réel de proxies entre les clients et le backend, qui doit être
  confirmé pour le déploiement. La sonde Express menée pendant l’audit a montré
  que `1` peut sélectionner le proxy intermédiaire lorsqu’un proxy
  supplémentaire est présent ; le choix mesuré `2` ou `'loopback'` ne doit pas
  être appliqué sans confirmer la topologie réelle de Vercel/CDN.
- Les limiteurs continuent d’utiliser des compteurs en mémoire, donc non
  partagés entre instances. Ce lot ne met pas en place de store distribué.
- Aucun test navigateur, déploiement Vercel ni accès à Supabase réel n’a été
  effectué.
