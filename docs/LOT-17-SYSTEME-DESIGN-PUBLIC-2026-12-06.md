# Lot 17 — Premières primitives du système de design public

Date : 6 décembre 2026  
Branche : `arena/9f150b80-rootproducts`

---

## 1. Livré

- Création de `frontend/src/components/ui/` avec les composants réutilisables
  `Button`, `Field`, `Card`, `Badge`, `Notice`, `Section` et `EmptyState`.
- Les boutons sont `type="button"` par défaut et gardent les états clavier
  `focus-visible`; un type explicite `submit` reste possible.
- `Field` relie label, aide et erreur au champ, gère l'identifiant automatique
  et annonce l'erreur.
- Ajout dans Tailwind de l'échelle typographique publique 12/14/16/18/24/32/48
  et des rayons 8/12/16/24. Les anciennes valeurs expressives restent
  disponibles pour éviter de restyler les pages non migrées.
- Adoption pilote dans l'état vide du catalogue (`Products.tsx`) : il utilise
  maintenant `EmptyState` et `Button` plutôt que ses styles locaux.
- Ajout de tests de rendu/accessibilité pour les contrats essentiels.

## 2. Vérifications

`npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`, `npx vitest run` et
`npx vite build` passent. Vitest : **29 fichiers, 405 tests**. ESLint :
0 erreur, 11 avertissements déjà présents. Le build signale encore les options
esbuild dépréciées de la configuration Vite.

## 3. Ce lot ne prétend pas terminer P1-16

C'est le socle et une page pilote, pas une migration globale. Les pages publiques
n'utilisent pas encore toutes ces primitives; les tailles/rayons arbitraires
restent donc dans les vues historiques. La revue complète des contrastes et des
55 anciens `outline-none` n'est pas faite par ce lot. Il faudra migrer par zones,
contrôler chaque rendu, puis exécuter une revue clavier et contraste plus large.
