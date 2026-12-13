# Lot 13 — Boutons sans `type` : le défaut invisible (P1-17, volet formulaires)

Date : 6 décembre 2026
Branche : `arena/9f150b80-rootproducts`
Périmètre : robustesse des formulaires du front.

---

## 1. Constat

En HTML, un `<button>` **sans attribut `type` vaut `type="submit"`**. Dès qu'il
se trouve dans un `<form>`, un clic déclenche l'envoi du formulaire au lieu de
l'action prévue.

Relevé sur le front : **82 boutons sur 180** ne déclaraient pas leur `type`.
Aucun n'était dans un formulaire le jour du relevé — donc aucun bug visible
aujourd'hui. Mais plusieurs vivent dans des pages qui contiennent un `<form>`
(panier, produits, détail de commande, blog) : il suffit qu'un bloc soit
déplacé, ou qu'un formulaire soit ajouté autour d'existants, pour obtenir un
bouton « Supprimer du panier » qui envoie le formulaire à la place.

C'est un défaut **latent** : aucune vérification ne le signalait, et `eslint`
ne l'attrape pas sans règle dédiée (`react/button-has-type`, que la
configuration n'active pas).

## 2. Livré

- `type="button"` explicite sur les **82 boutons** concernés, dans 21 fichiers.
  Les boutons d'envoi de formulaire (`Contact`, etc.) gardent `type="submit"`,
  mais l'écrivent désormais explicitement.
- Nouveau garde-fou `frontend/src/utils/buttonType.test.ts` : il parcourt tout
  `src/**/*.tsx`, ignore les commentaires, et échoue en nommant fichier et
  ligne de chaque bouton sans `type`. Il vérifie aussi qu'au moins un bouton
  `type="submit"` existe — pour que le test ne puisse pas passer sur un front
  vide ou mal analysé.

## 3. Vérifications exécutées (ce qui est **vérifié**)

| Contrôle | Résultat |
| --- | --- |
| Front `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 erreur |
| Front `npx eslint .` | ✅ 0 erreur, 11 avertissements (inchangé) |
| Front `npx vitest run` | ✅ **401/401** (+3 boutons) |
| Front `npx vite build` | ✅ OK |

Back : non modifié par ce lot (`tsc` 0, **274/274** au lot précédent, inchangé).

## 4. Ce que ce lot ne prétend **pas** corriger

- **P1-17 dans son ensemble** reste partiel : les 55 `outline-none` de l'audit
  ne sont plus tous un problème (un anneau `:focus-visible` global a été
  rétabli), mais je n'ai pas revérifié les 55 emplacements un par un.
- **P1-18 (contrastes)** : les classes fautives de l'audit ne sont plus
  utilisées comme couleur de texte dans les pages couvertes par
  `contrast.test.ts`. Ce test ne couvre pas **toutes** les pages publiques
  (le blog, `CommandeDetail`, `Account`, les pages légales n'y figurent pas) :
  l'absence de régression y est probable mais non prouvée.
- Aucune vérification en navigateur réel : je ne peux pas confirmer
  visuellement qu'un clic ne soumet plus rien. La correction est mécanique et
  vérifiée par analyse de source, pas par exécution.
