# Lot 14 — Limitation de débit et CSP : deux protections qui ne protégeaient pas

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`

---

## 1. Limitation de débit : la protection anti-brute-force levait une erreur

### Constat

Les limiteurs d'authentification (`login`, `register`, `forgot-password`), de
recherche et d'administration utilisaient un `keyGenerator` maison qui lisait
directement `x-forwarded-for` / `socket.remoteAddress`.

`express-rate-limit` (v8 installé) **refuse** cette pratique : un générateur de
clé qui manipule une IP doit passer par `ipKeyGenerator`, sinon les clients
IPv6 ne sont pas regroupés par sous-réseau (/56) et changent de clé à chaque
requête. La bibliothèque signale ce cas par `ERR_ERL_KEY_GEN_IPV6`.

Deuxième défaut : les limiteurs utilisaient encore l'option **`max`**,
dépréciée et remplacée par `limit`. Vérifié dans `node_modules`, pas supposé.

### Preuve, pas supposition

Le nouveau test `backend/src/tests/rateLimit.test.ts` **reproduit** la
configuration fautive et vérifie que le validateur se déclenche ; il vérifie
ensuite que la configuration corrigée ne produit plus aucun
`ERR_ERL_KEY_GEN_IPV6` (0 occurrence dans la sortie du test contre 5 avant).
Il monte aussi un vrai serveur Express et vérifie le comportement observable :

| Comportement | Résultat |
| --- | --- |
| 3 tentatives autorisées, la 4e renvoie 429 | ✅ |
| une autre IP n'est pas pénalisée | ✅ |
| un autre e-mail sur la même IP n'est pas pénalisé | ✅ |
| la configuration du projet n'utilise plus `max` | ✅ |

### Correction

- `ipKey(req)` : une seule fonction, qui passe par `ipKeyGenerator`. Tous les
  limiteurs l'utilisent — plus de lecture manuelle d'en-tête.
- `max` → `limit` partout : `RateLimitMiddleware`, `ContactRateLimitMiddleware`,
  `server.ts` (limiteur global).
- `createAdminLimiter(action, limit)` : le paramètre ne s'appelle plus `max`.

### Ce que ce lot ne prouve pas

`req.ip` n'est fiable que si les proxies de confiance sont déclarés. **Le
serveur ne le fait pas** (`app.set('trust proxy', …)` absent), alors qu'il est
déployé derrière Vercel. Conséquence possible : `req.ip` renvoie l'adresse du
proxy, donc **tous les visiteurs partagent la même clé** et le limiteur global
(100 requêtes / 15 min) peut bloquer le site entier. C'est un risque
d'exploitation réel, non corrigé ici : la valeur à passer dépend du nombre de
sauts du déploiement, et je ne peux pas la vérifier d'ici.

## 2. CSP : une politique qui autorisait le mauvais domaine

### Constat

La politique de sécurité du contenu servie par l'API (`helmet`) déclarait :

- `connectSrc: ["'self'", "api.stripe.com"]` — Stripe **n'est utilisé nulle
  part** dans le code ;
- aucune autorisation pour `api.paymee.tn`, prestataire réellement appelé pour
  le paiement ;
- aucune autorisation pour `www.googletagmanager.com`, chargé par
  `useGoogleAnalytics`.

Une CSP qui interdit ce qu'on utilise et autorise ce qu'on n'utilise pas donne
l'illusion d'une protection.

### Correction

`backend/src/server.ts` : origines alignées sur le code réel — `paymee`
(production et sandbox), Google Tag Manager et Google Analytics pour la mesure
d'audience après consentement, `objectSrc 'none'`, `baseUri`/`formAction`
verrouillés sur l'origine.

### Ce que ce lot ne prétend pas

- **En production, l'interface est servie par Vercel** (build statique, voir
  `vercel.json`) ; cette CSP ne couvre que les réponses d'Express. Les en-têtes
  de l'interface dépendent de la configuration Vercel, que je ne peux pas
  vérifier d'ici.
- Aucun navigateur n'a été lancé : la politique est relue et justifiée, pas
  testée en conditions réelles.

## 3. Vérifications exécutées

| Contrôle | Résultat |
| --- | --- |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **279/279** (20 suites, +5 limiteurs) |
| Back : `ERR_ERL_KEY_GEN_IPV6` dans la sortie de test | ✅ 0 (contre 5 avant) |

Front : non modifié par ce lot.
