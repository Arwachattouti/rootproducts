# Lot 18 — Étendre la garde contre les régressions de contraste

Date : 6 décembre 2026  
Branche : `arena/9f150b80-rootproducts`

---

## 1. Constat

Le test de contraste recalculait correctement les ratios WCAG et vérifiait les
couleurs problématiques, mais ne parcourait qu'une liste courte de pages.
Plusieurs écrans publics (compte, commandes, blog, pages légales et
authentification) pouvaient donc réintroduire les classes de texte trop pâles
sans faire échouer le test.

## 2. Livré

- `contrast.test.ts` énumère désormais récursivement les pages publiques et
authentification, ainsi que les composants partagés hors back-office.
- La vérification continue de cibler les usages texte identifiés par l'audit
  (notamment `text-gray-400` et les opacités cacao inférieures à 70 %).
- Les commentaires de code sont écartés du scan pour éviter de confondre une
  mention historique avec une classe réellement rendue.
- Aucun nouvel usage fautif n'a été détecté dans les sources publiques
  actuellement parcourues.

## 3. Vérification et limites

- `npx vitest run src/utils/contrast.test.ts` : **55 tests réussis**.
- Cette extension ne mesure pas les couleurs calculées par le navigateur, les
  contrastes de texte superposé à une image, ni les contrastes des couleurs
  dynamiques issues du contenu. Elle ne remplace donc pas une revue WCAG
  navigateur/clavier sur les écrans réels.
