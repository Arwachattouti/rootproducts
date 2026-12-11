# Lot 6 — Palette nommée, marque unique, promesses de délai (P1)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : P1-16 (système de design public, volet couleurs/échelles), P1-24 (marque), nettoyage des promesses de délai, retrait de Leaflet.

---

## 1. P1-16 — Une palette et des échelles nommées

### Ce qui n'allait pas

L'audit comptait **182 tailles de texte** et **62 rayons** arbitraires, et les
couleurs de la charte étaient écrites en clair plus de **1 000 fois** :

| Couleur | Occurrences avant | Forme |
| --- | --- | --- |
| `#4B2E05` (cacao) | 454 | `text-[#4B2E05]` |
| `#357A32` (olive) | 446 | `bg-[#357A32]`, `text-[#357A32]`… |
| `#FDFCF9` (crème) | 46 | `bg-[#FDFCF9]` |
| `#556B2F`, `#4A5303`, `#C8AD7F`, `#F5F2EA` | 97 | idem |

Une correction de teinte imposait un chercher/remplacer sur 47 fichiers.

### Ce qui est fait

**`tailwind.config.js`** déclare désormais, sans changer une seule valeur :

- couleurs : `cacao`, `olive`, `creme`, `olive-fonce`, `terre`, `sable`,
  `paille` — chacune annotée de son **contraste mesuré** (ex. `cacao` 12,41:1,
  `olive` 5,27:1, `sable` réservé aux filets décoratifs, jamais au texte) ;
- tailles de texte : `micro` (10 px), `badge` (11 px), `caption` (12 px),
  `body` (14 px), `lead` (16 px) — aucune taille inférieure à 10 px n'est
  prévue, `text-[8px]` et `text-[9px]` restant illisibles ;
- rayons : `card` (24 px), `panel` (32 px), `hero` (40 px).

**Migration** : les 47 fichiers concernés utilisent maintenant `text-cacao`,
`bg-olive`, `border-sable`… Le rendu est identique au pixel
(les valeurs sont reprises à l'identique) ; seules les classes changent.

### Ce qui reste (assumé)

Les tailles de texte et rayons **arbitraires** n'ont pas été réécrits en masse :
ils restent lisibles dans le code et ne cassent rien. Les classes nommées sont
la voie pour toute modification future ; un remplacement automatique de
`text-[10px]` → `text-micro` est sans risque mais représente ~230 lignes de
diff sans effet visuel — il sera fait à la prochaine refonte d'écran, pas dans
un lot de correction.

---

## 2. P1-24 — Une seule marque

- `backend/src/config/brand.ts` était déjà la source unique côté API
  (`BRAND_NAME = 'ROOT history'`), mais **les e-mails et la facture PDF**
  écrivaient encore « Root Products » : expéditeur, signature, pied de page,
  alerte d'inventaire, bas de facture. Tout passe désormais par `BRAND_NAME`.
- L'ancien test `__tests__/services/SeoService.test.ts` attendait
  `'Root Products'` : corrigé en `'ROOT history'`.
- Barre latérale du back-office : « ROOT history Admin ».
- `frontend/src/utils/MetaTags.ts` (**0 import**, code mort depuis toujours, et
  porteur de `aggregateRating` sur des avis qui n'existent pas) est **supprimé**
  plutôt que corrigé : l'enrichir aurait été du travail perdu, et le garder
  laissait un piège pour le prochain intervenant.

---

## 3. Promesse de délai retirée des e-mails

L'e-mail de commande annonçait « ⏱ Délai de livraison estimé : 3-5 jours
ouvrables ». Aucune règle du système ne garantit ce délai. Remplacé par :

> « Votre commande est transmise au service livraison. Suivez son état depuis
> votre compte, rubrique « Mes commandes ». »

C'est une description du fonctionnement réel (le statut change, le client peut
le consulter) et non une promesse commerciale invérifiable.

---

## 4. Leaflet entièrement retiré

`MapView.tsx` avait été supprimé au lot 4 ; il restait la feuille de style
(`index.css`, 4 blocs), les règles `.custom-popup`/`.custom-marker` et la
dépendance `leaflet` + `@types/leaflet` dans `package.json`.

Tout est retiré : plus aucune trace de Leaflet dans `src/`, dépendances
désinstallées. Bénéfice : **CSS plus léger** et plus aucune raison de charger
une bibliothèque de cartographie sur un site qui n'affiche pas de carte.

---

## 5. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ 0 erreur, 11 avertissements (inchangé) |
| Front `npx vitest run` | ✅ **368/368** (22 fichiers) |
| Front `npx vite build` | ✅ `index-B7jvhpaO.js` **224,70 kB** / 64,20 kB gzip |
| Back `npx tsc --noEmit` | ✅ 0 erreur |
| Back `npx jest` | ✅ **232/232** (15 suites) |

Le bundle est stable malgré les 47 fichiers touchés — attendu : seules des
classes CSS changent, et les valeurs sont identiques.

Non vérifié ici : rendu navigateur (Chromium ne démarre pas), comparaison
visuelle avant/après des 47 écrans.

---

## 6. Décisions prises

- **Aucune valeur de couleur modifiée.** Ce lot nomme l'existant ; il ne
  redessine rien. Une teinte changée sans validation visuelle serait une
  régression silencieuse.
- **`MetaTags.ts` supprimé, pas réparé.** Un module jamais importé qui produit
  des données structurées avec des notes inventées est un risque, pas un actif.
- **Les tailles arbitraires restent** tant qu'aucune refonte d'écran ne les
  réécrit : les nommer maintenant produirait un diff massif sans bénéfice
  visible.

---

## 7. Reste

- **P1-16 (suite)** : composants `components/ui/` (Button, Field, Card, Badge,
  Notice) construits sur ces tokens, puis migration page par page.
- **P1-13** WhatsApp — seulement quand un numéro sera fourni.
- **P1-17/18** : déjà traités au lot 3 (anneau de focus global, contrastes) ;
  contrôle final à refaire après la migration des composants.
- **Back-office** : exposer allergènes/conservation/DDM et le slug d'article.
- **P2** : historique de statut, analytics sans consommateur, N+1, tri/export
  des tableaux admin.
- **Données à fournir** : photos des familles, 15 allégations santé (§7),
  coordonnées légales (`company.ts`), numéro WhatsApp.
