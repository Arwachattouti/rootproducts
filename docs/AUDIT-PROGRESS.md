# Avancement de l’audit — ROOT history

Branche de travail : `audit-fixes` (créée le 24/11/2026). Les fichiers déjà modifiés avant le début des corrections sont préexistants et doivent rester hors des commits de cette tâche sauf séparation sûre du diff. Aucun contenu de `backend/.env` ne doit être lu/affiché/commité.

## Référence avant correction

| Commande | Résultat constaté |
|---|---|
| `npm run build` (racine) | Échec : script `build` absent dans `package.json` racine. |
| `npm run build` (`frontend/`) | Réussi ; Vite 5.4.8, bundle principal ~938 Ko non gzip et avertissement chunk > 500 Ko. |
| `npm run lint` (`frontend/`) | Échec : 147 erreurs, 14 avertissements. |
| `npm test -- --runInBand` (`backend/`) | Échec pendant le chargement de `server.ts` : initialisation MongoDB non disponible et `process.exit(1)`. Ne pas relancer avant isolation de la config d’environnement de test ; aucune valeur secrète n’a été affichée. |
| `npm run build` (`backend/`) | Échec TypeScript : `backend/tsconfig.json` utilise une valeur invalide pour `ignoreDeprecations` (`6.0`). |
| `npm audit --json` (`frontend/`) | 30 avis : 19 high, 9 moderate, 2 low. |
| `npm audit --json` (`backend/`) | 31 avis : 3 critical, 14 high, 12 moderate, 2 low. |

## Suivi par ID

Statuts : ⏳ à faire · 🛠 en cours · ✅ corrigé et vérifié · ◐ partiel · ⛔ intervention externe requise.

| ID | Statut | Fichiers prévus / modifiés | Preuve |
|---|---|---|---|
| SEC-01 | 🛠 | `backend/src/controllers/paymentController.ts`, `backend/src/config/payment.ts` (à créer), `backend/.env.example` | Référence : secret présent dans le code ; retrait/configuration à réaliser. Révocation par le propriétaire Paymee requise. |
| SEC-02 | ⏳ | Paiement, modèle commande, routes et tests | Référence : flux actuel non lié de façon sûre à la commande. |
| LEG-01 | ⏳ | Config entreprise et pages légales | Référence : valeurs entreprise à remplacer par `[À COMPLÉTER]`. |
| LEG-02 | ⏳ | Consentement, tracker et métadonnées | GA/identifiant visiteur doivent être bloqués avant consentement. |
| LEG-03 | ⏳ | Bannière et préférences de confidentialité | Aucune interface de choix repérée. |
| CONTENT-01 | ⏳ | Pages légales et texte | Exactitude juridique à faire valider par le propriétaire/conseil. |
| SEC-03 | ⏳ | Lockfiles des deux paquets | Référence npm audit ci-dessus ; mises à jour en lots nécessaires. |
| SEC-04 | ⏳ | Middleware CSRF, routes mutatives, frontend API | Stratégie cookie/CORS/CSRF à implémenter et vérifier. |
| SEC-05 | ⏳ | Contact, validation, limiteur, email backend | EmailJS côté client à retirer ; stockage backend à maintenir comme vérité. |
| STR-01 | ⏳ | Routeur et page 404 | Fallback absent. |
| FUNC-01 | ⏳ | FAQ, livraison/retours, plan HTML, reset mot de passe | Pages et flux manquants. |
| UX-01 | ⏳ | Checkout/commande/paiement/tests | Paiement de bout en bout non prouvé. |
| UX-02 | ⏳ | Témoignages et données de contact | Données tierces/génériques à supprimer/remplacer. |
| SEO-01 | ⏳ | HTML, favicon, sitemap/robots, déploiement | Domaine/crawlabilité à corriger. |
| SEO-02 | ⏳ | Métadonnées et schema | Couverture complète à établir. |
| PERF-01 | ⏳ | Assets et composants image | Sources lourdes ; conversion/responsive à faire. |
| PERF-02 | ⏳ | Scripts, routes et bundle | Découpage et chargement différé à contrôler. |
| A11Y-01 | ⏳ | Formulaires, navigation, styles | Audit axe/Lighthouse pas encore réalisé. |
| CODE-01 | ⏳ | Imports, scripts et fichiers d’essai | Liste de suppression à présenter avant toute suppression. |
| CODE-02 | ⏳ | `.gitignore`, fichiers log, CI, README | Aucun fichier existant ne sera supprimé ; retrait du suivi seulement après inspection sans exposer les secrets. |

## Interventions requises du propriétaire

- Révoquer le jeton Paymee qui a été exposé dans le contrôleur, puis générer un nouveau jeton et le saisir dans la configuration de déploiement (ne pas le partager ici).
- Fournir l’identifiant GA réel si Google Analytics doit être activé ; sinon laisser GA désactivé.
- Fournir les informations légales et de contact exactes ; elles resteront `[À COMPLÉTER]` jusque-là.
- Faire relire les documents juridiques par un conseil compétent.
- Confirmer toute suppression de fichiers qui seraient démontrés inutilisés.
- Valider séparément une éventuelle purge de l’historique Git après mesure du risque ; aucune réécriture/force-push ne sera faite sans accord explicite.
