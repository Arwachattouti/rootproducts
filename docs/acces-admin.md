# Accès administrateur et comptes de test

> **Le mot de passe n'est jamais écrit dans ce dépôt.** Il t'a été communiqué
> séparément (message de la session). Change-le après la première connexion.

## Connexion

| | |
|---|---|
| Site | https://rootproducts.vercel.app |
| Connexion | https://rootproducts.vercel.app/login |
| Back-office | https://rootproducts.vercel.app/admin |
| E-mail administrateur | `roothistory@roothistory.tn` |
| Rôle | `admin` |
| Mot de passe | communiqué hors dépôt — à changer après la 1re connexion |

Après connexion, le menu affiche le lien **Administration** (visible
uniquement pour un compte `admin`).

## Comptes clients de démonstration

Créés pour que le back-office contienne des données réelles. Identifiables
par leur domaine `@demo.roothistory.tn` et leurs commandes `is_demo = true`
(mention `[DÉMO]` dans les notes).

| E-mail | Rôle | Commandes |
|---|---|---|
| `amina@demo.roothistory.tn` | client | 2 (livrée, en attente) |
| `youssef@demo.roothistory.tn` | client | 1 (confirmée) |
| `leila@demo.roothistory.tn` | client | 1 (expédiée) |

Ces trois comptes partagent un mot de passe de démonstration, communiqué
hors dépôt (il n'est volontairement écrit nulle part ici). Pour le
redéfinir : `node backend/scripts/create-admin.js` ou une mise à jour
manuelle du hash bcrypt côté base.

## Supprimer toutes les données de démonstration

```sql
delete from orders where is_demo = true;
delete from app_users where email like '%@demo.roothistory.tn';
```

Les 17 produits réels ne sont pas concernés.

## Créer un autre administrateur

```bash
cd backend
node scripts/create-admin.js
```

Le script demande l'e-mail et le mot de passe (saisie masquée), vérifie la
robustesse du mot de passe, refuse un e-mail déjà utilisé, et n'écrit jamais
le mot de passe en clair (hash bcrypt coût 12).

## Ce qui a été corrigé pour que l'administration fonctionne

1. **Cookie de session** : toujours marqué `Secure` auparavant → rejeté par
   le navigateur hors HTTPS ; passage à `secure` uniquement en production et
   `sameSite: lax`.
2. **CSRF** : le double-submit était exigé sur `/users/login`, alors qu'aucun
   cookie CSRF ne peut exister avant la connexion → routes d'authentification
   publiques exemptées (les requêtes authentifiées restent protégées).
3. **Réponse de connexion** : l'utilisateur était renvoyé dans une enveloppe
   `{ success, message, user }` alors que le store Redux utilise la réponse
   telle quelle → l'utilisateur est désormais à la racine (l'enveloppe est
   conservée pour compatibilité).
4. **Tableau de bord** : `/admin` crashait car l'API renvoyait une structure
   différente de celle attendue → `AdminController` aligné sur le contrat
   `AdminStats` (CA jour/semaine, panier moyen, conversion, LTV, historique
   30 jours, alertes marketing).
5. **Écrans cassés** : 6 pages appelaient `/api/admin/*` (routes inexistantes,
   agrégations MongoDB mortes) → remplacées par des endpoints Supabase réels.

## Vérifications automatiques

```bash
cd backend  && npm test   # 151 tests : auth, dashboard, retours, contrats d'URL, schéma SQL
cd frontend && npm test   # 194 tests : parcours atelier, contrats et mise en page du back-office
```
