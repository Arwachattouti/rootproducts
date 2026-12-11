# ROOT history — description complète du site

> Document rédigé le 11 décembre 2026 à partir du code réellement en place
> (front, back-office, API, base de données), et non d'une intention. Chaque
> élément décrit ici existe dans le dépôt et fonctionne, sauf ceux signalés
> explicitement au chapitre 10.

---

## 1. En une phrase

**ROOT history est une boutique en ligne tunisienne de produits du terroir
(épices, huiles, miels, douceurs, plantes, céréales) doublée d'un récit : celui
des producteurs qui les cultivent, des régions d'où ils viennent et des
ateliers où l'on apprend à les transformer.**

Le site ne vend pas seulement des bocaux : il vend la **traçabilité** — savoir
qui a produit, où, comment, et à quel prix juste.

---

## 2. L'idée directrice et l'objectif

### 2.1 Le problème que le site résout

Le marché tunisien du terroir souffre d'un paradoxe : des produits d'une grande
qualité (mloukhia de Soliman, harissa à la vapeur, huile de lentisque, miel
naturel) circulent mal, souvent anonymisés, parfois vendus sous une étiquette
générique. Le producteur y perd son nom, le client y perd la confiance.

**Le site corrige trois choses :**

1. **Nommer l'origine.** Chaque fiche produit porte une région (`Béja`,
   `Soliman`, `Nabeul`, `Tunis`, `Sfax`, `Kairouan`, `Bizerte`), un poids, une
   liste d'ingrédients et, quand il existe, un producteur rattaché.
2. **Rendre le producteur visible.** Un annuaire de producteurs et des fiches
   portrait (slug, localité, spécialité, histoire) sortent les agriculteurs de
   l'anonymat.
3. **Faire circuler le savoir.** Un journal (nutrition, culture, jardinage,
   cuisine, technique) et des ateliers réservables transforment l'achat en
   transmission.

### 2.2 Les quatre valeurs affichées sur la page d'accueil

| Valeur | Formulation publiée |
|---|---|
| **Qualité** | Soutenir les petits agriculteurs pour offrir des produits sains et de haute qualité. |
| **Durabilité** | Une agriculture respectueuse pour un impact positif sur les générations futures. |
| **Solidarité** | Valoriser le travail local et contribuer au développement du terroir tunisien. |
| **Transparence** | Un processus clair et responsable, de la terre jusqu'à votre table. |

### 2.3 La règle éditoriale la plus singulière du site

Le site **refuse de publier de faux avis**. Il l'annonce lui-même sur
l'accueil :

> « Nous ne publions pas d'avis avant d'avoir une commande réelle à vérifier.
> Chaque produit est décrit avec son origine, son poids et ses ingrédients — et
> rien d'autre. »

Les produits importés ont volontairement `rating = 0` et `review_count = 0` :
les notes du tableur d'origine (4,5 / 50 avis) étaient des estimations, elles
n'ont pas été reprises. C'est un choix de crédibilité, pas un oubli.

### 2.4 À qui s'adresse le site

| Public | Ce qu'il vient chercher | Où il le trouve |
|---|---|---|
| Client curieux | Comprendre un produit avant d'acheter | Fiche produit, page « Notre histoire », journal |
| Client pressé | Commander vite, payer simplement | Recherche d'en-tête, panier, tunnel en 1 écran |
| Client fidèle | Suivre ses commandes, gérer ses infos | « Mon espace », « Mes commandes » |
| Amateur de terroir | Rencontrer les producteurs, visiter | Annuaire, portraits, carte, ateliers |
| Propriétaire / équipe | Piloter ventes, stock, clients | Back-office `/admin` (13 écrans) |

---

## 3. Le socle technique (ce qui fait tourner le site)

### 3.1 Côté navigateur

- **React 18 + TypeScript + Vite**, routage `react-router-dom`.
- **Redux Toolkit + RTK Query** pour toutes les données : cache, invalidation
  par étiquette (`Product`, `Order`, `Cart`, `User`…), pas de `fetch` dispersé.
- **Tailwind CSS** avec une échelle de couleurs maison (`ink-50` → `ink-950`,
  `paper`).
- **Polices auto-hébergées** (aucune dépendance à Google Fonts) : **Lora**
  (SIL Open Font License) pour les titres, **Inter Variable** pour le texte.
- **Leaflet** pour la carte interactive des régions.
- **Recharts** pour les graphiques du tableau de bord.
- **react-helmet-async** pour les titres, descriptions et données structurées
  Schema.org page par page.
- **Service worker** : pages consultables hors ligne, **sans jamais mettre en
  cache une réponse d'API** (panier, commandes, profil restent privés).

### 3.2 Côté serveur

- **Node + Express 5 + TypeScript**, validation **Zod** sur chaque entrée.
- **Supabase (PostgreSQL) via PostgREST** : c'est la seule base branchée ; les
  anciens modèles Mongoose ont été retirés du code de production.
- **Commande atomique** : la création passe par une fonction PostgreSQL
  `create_order(...)` qui vérifie le stock, applique le coupon, calcule le total
  et décrémente les quantités dans une seule transaction.
- **Authentification** par JWT dans un **cookie httpOnly** (`secure` en prod,
  `sameSite: lax`), plus `logout` serveur.
- **Protection CSRF** par double soumission : le client récupère un jeton sur
  `/api/csrf-token` et le renvoie dans `x-csrf-token` à chaque écriture.
- **Sécurisation** : Helmet (CSP), HPP, limitation de débit (globale + renforcée
  sur contact et opérations sensibles), mots de passe bcrypt coût 12.
- **Facture PDF** générée côté serveur à chaque commande.
- **E-mails transactionnels** (confirmation de commande, changement de statut,
  contact, réinitialisation de mot de passe).
- **`/sitemap.xml` et `/robots.txt`** générés dynamiquement depuis le catalogue
  réel (produits publiés + articles publiés + pages statiques).
- **Santé** : `GET /api/health` vérifie la base et renvoie un rapport de
  diagnostic sans jamais exposer de secret.

### 3.3 Le modèle de données (16 tables)

`app_users` (clients et admins), `products`, `orders`, `carts`, `coupons`,
`blog_posts`, `contact_messages` (qui reçoit aussi les inscriptions newsletter),
`visits` (mesure d'audience),
`producers`, `producer_products` (rattachement produit ↔ producteur),
`workshops`, `workshop_bookings` (réservations d'atelier), `returns` (retours),
`inventory_alerts`, `marketing_metrics` (dépenses publicitaires saisies),
`store_settings` (réglages uniques du site).

---

## 4. Le parcours visiteur, page par page

### 4.1 Accueil `/`

Sept blocs, dans cet ordre :

1. **Bannière plein écran** avec trois niveaux de lecture : sur-titre « Produit
   du Terroir », titre `L'excellence de la tradition tunisienne`, phrase
   `Une alimentation durable, saine et responsable.` Deux boutons : *Découvrir*
   (vers la boutique) et *Notre histoire*.
2. **Produits mis en avant** — carrousel horizontal des fiches produits avec
   défilement automatique et glisser-déposer, alimenté par l'API (donc mis à
   jour sans redéploiement).
3. **Nos catégories** — trois grandes cartes illustrées : *Douceurs &
   confitures*, *Huiles & miels*, *Épices & condiments*.
4. **Nos valeurs** — les quatre valeurs du tableau ci-dessus, avec apparition
   au défilement.
5. **Teaser producteurs** — renvoi vers l'annuaire.
6. **Notre engagement** — le bloc « nous ne publions pas d'avis avant d'avoir
   une commande réelle ».
7. **Newsletter** — inscription par e-mail, avec message de confirmation.

### 4.2 Boutique `/products`

- **Recherche** libre (nom, description, catégorie, marque) — accessible depuis
  la barre de l'en-tête sur toutes les pages, transmise par `?search=`.
- **7 familles de filtres** : *Toute la collection*, *Épices & Condiments*,
  *Douceurs & confitures*, *Huiles & miels*, *Céréales & pâtes*, *Plantes &
  bien-être*, *Fruits secs & saison*.
- **Filtres complémentaires** : en stock uniquement, en promotion uniquement,
  fourchette de prix.
- **4 tris** : ordre traditionnel (saisi par le propriétaire), nom A→Z, prix
  croissant, prix décroissant.
- **Deux affichages** : grille ou liste.
- **Filtres et recherche sont partageables** : ils s'écrivent dans l'URL
  (`/products?category=huile,miel&search=mloukhia`), donc un lien envoyé par
  message rouvre exactement la même sélection.

### 4.3 Fiche produit `/product/:id`

- Galerie d'images, nom, prix, prix barré si promotion.
- **Sélecteur de format/variante** (poids, contenance) avec prix et stock
  propres à chaque variante — le prix affiché au panier est celui de la
  variante choisie, et le serveur recalcule avec la même règle.
- Badge de disponibilité calculé sur le stock réel.
- Description longue, **ingrédients**, **bienfaits**, origine et zone.
- **Avis clients** : formulaire de dépôt (note 1–5 + commentaire, réservé aux
  clients connectés) et liste des avis existants.
- **Produits associés** et **producteur rattaché** quand il existe.
- Données structurées Schema.org `Product` injectées dans la page (prix, devise
  TND, disponibilité), utiles à Google.

### 4.4 Carte des régions `/carte`

- **Carte interactive Leaflet** avec un marqueur par région productrice.
- Vue **liste** sur mobile (bascule carte / liste), barre de recherche de
  région.
- Chaque région affiche une description éditorialisée (ex. *Soliman — Cap Bon,
  agrumes et cultures maraîchères* ; *Sfax — huile d'olive et amandes*) et le
  nombre de produits qui en proviennent.

### 4.5 Annuaire des producteurs `/producteurs` et portraits `/producteurs/:slug`

- Recherche par nom ou localité.
- Cartes avec photo, localité, spécialité et un extrait d'histoire.
- Page portrait complète : récit, saisonnalité, produits du producteur, contact
  **seulement si le producteur a accepté d'être contacté**.
- Les données viennent de la table `producers`, gérables depuis le back-office.

### 4.6 Ateliers & visites `/ateliers` et `/ateliers/:slug`

- Calendrier des ateliers à venir : date, durée, prix par personne, nombre de
  places restantes, lieu.
- **Réservation en ligne** (nom, e-mail, téléphone, nombre de places, message,
  consentement) : la place est enregistrée et confirmée par e-mail.
- Aucun paiement n'est demandé en ligne : le règlement se fait sur place.
- Les ateliers passés disparaissent automatiquement du calendrier.

### 4.7 Carnets de terroir `/atelier-producteurs`

Atelier numérique de démonstration : fiches producteurs illustratives que l'on
peut composer et conserver (stockage local), avec import de photo et aperçu.
C'est un espace pédagogique, volontairement séparé du catalogue réel.

### 4.8 Journal `/blog` et article `/blog/:id`

- Grille d'articles classés par **catégorie** (Nutrition, Culture, Jardinage,
  Cuisine, Technique), avec image, extrait, auteur, temps de lecture.
- Article complet avec balisage Schema.org `Article`, partage social, articles
  liés, retour au journal.
- Seuls les articles **publiés** sont visibles ; les brouillons restent au
  back-office.

### 4.9 Panier `/panier`

- Lignes produits avec image, nom, format choisi, prix unitaire réel, quantité
  modifiable (+/−), suppression.
- Sous-total, frais de livraison calculés depuis les réglages du back-office
  (**gratuit au-delà d'un seuil configurable**), total.
- État vide soigné avec renvoi vers la boutique.
- Panier persistant côté serveur (table `carts`), donc conservé d'un appareil à
  l'autre pour un client connecté.

### 4.10 Paiement `/paiement`

- Récapitulatif complet : lignes, sous-total, réduction, livraison, total.
- **Code promo** appliqué en direct (`POST /api/coupons/validate`) avec
  message de refus explicite.
- **Formulaire d'adresse** : rue, ville, code postal, pays.
- **Paiement à la livraison** (mode par défaut, toujours disponible) et
  **paiement en ligne Paymee** lorsque le prestataire est configuré.
- **Protection anti-doublon** : chaque tentative porte une clé d'idempotence
  (uuid) ; un double clic ne crée pas deux commandes.
- Le stock est vérifié et décrémenté côté serveur au moment de la commande —
  pas dans le navigateur. Si un article est épuisé, l'erreur revient en clair.

### 4.11 Confirmation `/order-success`

- Message de succès, **référence lisible** de la commande (format `CMD-XXXXXX`),
  rappel du mode de paiement et du délai.
- La référence survit au rafraîchissement de la page (session), et le bouton
  « Suivre ma commande » mène à la fiche détaillée.

### 4.12 Espace client `/account` et commandes `/mes-commandes`, `/commande/:id`

- **Profil** : prénom, nom, e-mail, téléphone, modification en place.
- **Mot de passe** : changement avec confirmation.
- **Commandes** : liste avec statut coloré — *En attente*, *Confirmée*,
  *Expédiée*, *Livrée*, *Annulée* — total, date, dépliage du détail (articles,
  adresse de livraison).
- **Fiche commande** : détail complet, chronologie, adresse, mode de paiement,
  lien de suivi.
- **Déconnexion** réelle côté serveur (cookie invalidé).

### 4.13 Contact `/contact`

- Formulaire (nom, e-mail, sujet, message) avec **limitation de débit**
  anti-spam et accusé de réception.
- Coordonnées affichées **uniquement si elles sont renseignées** (téléphone,
  e-mail, adresse) : le site ne montre jamais de champ vide ni de texte
  technique.
- Les messages arrivent dans le back-office (table `contact_messages`) et sont
  recopiés par e-mail.

### 4.14 Pages d'information et pages légales

| Page | Contenu |
|---|---|
| `/about` | « L'Âme du Terroir Tunisien » : récit de la marque, de la terre à la table |
| `/faq` | 7 questions réelles : commander, payer, zones, frais et délais, suivre, retour, allergènes |
| `/livraison-retours` | Zones, délais, frais, et procédure de réclamation |
| `/mentions-legales` | Éditeur, hébergement, propriété intellectuelle |
| `/conditions-generales-de-vente` | Vendeur, produits et prix, commande, livraison, retours, médiation |
| `/privacy` | Données collectées, finalités, durées, destinataires, droits |
| `/privacy/preferences` | Bandeau de choix : accepter ou refuser la mesure d'audience, modifiable à tout moment |
| `/plan-du-site` | Plan complet, avec toutes les pages ci-dessus |
| `*` | Page 404 dédiée, avec retour à l'accueil |

**Aucune de ces pages n'affiche de placeholder** : si une information
d'entreprise manque encore côté propriétaire, elle est simplement masquée au
public (et signalée en mode développement), plutôt que remplacée par
« [À COMPLÉTER] ».

### 4.15 Comptes `/login`, `/register`, `/forgot-password`, `/reset-password`

- Connexion par e-mail + mot de passe, message d'erreur serveur affiché tel
  quel (jamais « undefined »).
- Inscription avec vérification de la confirmation du mot de passe.
- **Mot de passe oublié** : jeton à usage unique, e-mail contenant un lien
  `/reset-password?email=…&token=…`, expiration contrôlée.
- Après connexion, retour automatique à la page demandée (ex. `/panier` →
  `/paiement`).

---

## 5. Le back-office `/admin` (13 écrans)

Réservé au rôle `admin` (garde de route + vérification serveur sur chaque
route). Le langage visuel y est volontairement **calme** : noir, blanc, gris,
la couleur étant réservée aux statuts et alertes.

### 5.1 Tableau de bord

- **8 indicateurs en une seconde** : chiffre d'affaires du jour, visiteurs du
  jour, CA de la semaine, commandes du jour, panier moyen, taux de conversion,
  nouveaux clients, valeur vie client (LTV).
- **Alertes automatiques** : ROAS publicitaire sous le seuil, paniers
  abandonnés en nombre.
- **Trois onglets** :
  - *Performance* : courbe du CA sur 30 jours, répartition du CA par catégorie,
    LTV.
  - *Mouvement clients* : paniers abandonnés à relancer (nom, téléphone,
    montant, heure) et clients « indécis » (origine d'acquisition).
  - *Meta Ads* : saisie manuelle des dépenses, impressions, clics, commandes et
    revenu, avec calcul automatique du **CPM, CTR, CPC, CR, CPA et ROAS** et
    comparaison aux objectifs.

### 5.2 Produits

- Liste avec recherche, statut de stock, prix, catégorie, référence (SKU).
- Création et édition en panneau latéral : nom, prix, description, catégorie,
  stock, images, poids, ingrédients, bienfaits, origine, SKU, rattachement à un
  producteur.
- Suppression avec confirmation modale.
- **Statistiques** : nombre de produits, ruptures, stock faible (< 10).

### 5.3 Commandes

- Liste filtrable par statut et par recherche (client, référence).
- Changement de statut (*En attente* → *Confirmée* → *Expédiée* → *Livrée* /
  *Annulée*) — l'annulation **remet automatiquement les articles en stock**
  (fonction PostgreSQL dédiée).
- Détail de commande : articles, adresse, paiement, notes internes, numéro de
  suivi.
- **Téléchargement de la facture PDF**.
- Suppression réservée, avec limitation de débit.

### 5.4 Clients

- Liste des clients avec recherche par nom ou e-mail.
- Pour chacun : commandes passées, total dépensé, panier moyen, dernière
  commande, statut du compte.
- Fiche « compte concerné » pour agir sur un utilisateur.

### 5.5 Codes promo

- Création de codes **en majuscules, sans espace**, visibles par les clients.
- Deux types : **pourcentage** ou **montant fixe en dinars**.
- Conditions : panier minimum, nombre d'utilisations maximum, date
  d'expiration (facultative = pas d'échéance), activation/désactivation.
- Suivi du nombre d'utilisations réel.
- Validation appliquée **côté serveur** au moment de la commande, en plus de
  l'affichage dans le tunnel.

### 5.6 CRM

- Vue consolidée des clients : segmentation, origine d'acquisition, activité,
  valeur.
- Base pour les relances (clients inactifs, paniers abandonnés).

### 5.7 Inventaire

- Alertes de stock calculées en temps réel : produit, stock actuel, seuil,
  gravité (*rupture*, *critique*, *faible*).
- Acquittement d'une alerte (elle réapparaît tant que le stock n'est pas
  remonté : pas de fausse tranquillité).
- Accès direct à la fiche produit pour réapprovisionner.

### 5.8 Retours

- Demandes de retour : commande concernée, motif, statut.
- Décision **approuver** ou **refuser**, enregistrée avec son auteur et sa date,
  et répercutée sur la commande.

### 5.9 Journal (blog)

- Liste des articles avec état publié / brouillon.
- Éditeur : titre, catégorie, auteur, temps de lecture, extrait, contenu, image
  (téléversement Cloudinary ou URL), étiquettes.
- Publication / dépublication en un clic.

### 5.10 Producteurs

- Liste, création, édition, suppression.
- Champs : nom, slug, localité, spécialité, histoire, saisonnalité, photo (avec
  texte alternatif), contact (uniquement si autorisé).
- Rattachement produit ↔ producteur.

### 5.11 Ateliers

- Liste des ateliers, création, édition, suppression.
- Champs : titre, slug, date et heure, durée, prix, nombre de places, lieu,
  description.
- **Réservations** : liste des inscrits par atelier, changement de statut
  (confirmé, annulé, présent).

### 5.12 Paramètres (6 onglets)

1. **Général** : nom du site, description, e-mail et téléphone de contact,
   adresse, logo (téléversement Cloudinary).
2. **Notifications** : e-mails de commande, alertes de stock, newsletter.
3. **Livraison** : frais standard, frais express, **seuil de gratuité** — ces
   valeurs sont celles réellement appliquées au panier et au tunnel.
4. **Paiement** : activation des moyens de paiement.
5. **SEO** : titre et description par défaut, mots-clés.
6. **Sécurité** : options du compte.

---

## 6. L'identité visuelle

### 6.1 La vitrine : terroir et papier

| Rôle | Couleur | Usage |
|---|---|---|
| Marron profond | `#4B2E05` | Titres, textes forts, boutons principaux |
| Vert olive | `#357A32` | Accents, liens, validations |
| Crème | `#F5F2EA` | Fonds de section, respiration |
| Blanc cassé | `#FDFCF9` | Fond de page |

Titres en **Lora** (serif, éditorial), texte en **Inter**. Le résultat cherche
l'impression d'un carnet de producteur plutôt que d'une place de marché.

### 6.2 Le back-office : encre et silence

Échelle `ink` du `#0B0F13` au `#F2F3F4`, fond `paper #FAFAF9`, filets fins,
rayons 10–14 px. Les seules couleurs sont les **statuts** (vert émeraude,
ambre, rose). Un back-office doit se lire vite, pas séduire.

### 6.3 Responsive

Chaque écran est construit mobile d'abord : navigation en tiroir sur téléphone,
tableaux transformés en cartes, carte Leaflet avec bascule carte/liste,
carrousel à défilement horizontal tactile.

### 6.4 Accessibilité et confiance

Textes alternatifs sur les images, libellés de formulaires, contrastes corrigés
(`ink-400` remonté à 4,7:1 sur blanc), focus visibles, `aria-label` sur les
boutons icônes, langue déclarée `fr`.

---

## 7. Le catalogue actuel

**17 produits réels** importés depuis le tableur du propriétaire, répartis en
catégories : `poudre`, `condiments`, `sauce`, `huile`, `miel`, `confiture`,
`graines`, `pâtes traditionnelles`, `produits céréaliers`, `plantes
aromatiques`, `kit`, `fruits secs`, `produit de la saison`.

Exemples présents : corète finement moulue (Mloukhia) du Cap Bon, harissa
traditionnelle à la vapeur, confiture aux agrumes, couscous complet de blé dur,
miel naturel extra, sauce pesto artisanale, café turc aux agrumes, hlalem,
nwasser, verveine séchée, eau florale de lavande, huile de lentisque, dattes
naturelles, pain andalous, banadhej, laurier séché, felfel bar el abid.

Les **produits de démonstration** (`is_demo = true`) existent en base pour les
tests mais ne sont **jamais** exposés à la boutique publique ni au sitemap.

---

## 8. La mesure et le marketing (dans le respect du visiteur)

- **Mesure d'audience interne** : pages vues, visiteurs uniques, pages les plus
  consultées, taux de conversion — **désactivée tant que le visiteur n'a pas
  accepté**, et révocable à tout moment.
- **Google Analytics** optionnel, chargé uniquement après consentement
  (`VITE_GA_ID`).
- **Bandeau de consentement** avec préférences détaillées (`/privacy/preferences`).
- **Newsletter** : inscription depuis le pied de page et la page d'accueil,
  enregistrée en base (sujet dédié « Newsletter »), avec protection anti-robot
  par champ piège et message « vous êtes déjà inscrit » pour les doublons.
- **Alimentation du back-office** : chaque visite alimente les statistiques du
  tableau de bord ; chaque commande alimente les indicateurs commerciaux.

---

## 9. Les parcours complets, de bout en bout

**Achat classique**
Accueil → Boutique → filtre *Huiles & miels* → fiche produit → choix du format
→ panier → code promo → adresse → paiement à la livraison → confirmation
`CMD-…` → e-mail de confirmation → back-office : la commande apparaît *En
attente*, l'admin la passe *Confirmée* puis *Expédiée*, le stock a été
décrémenté à la commande, la facture PDF est disponible.

**Paiement en ligne (Paymee)**
Même parcours jusqu'au paiement → redirection vers la page sécurisée Paymee →
retour sur le site → le webhook signé (checksum MD5) confirme le paiement côté
serveur, passe la commande en *Confirmée* et en *payée*. Une redirection
navigateur seule ne vaut jamais confirmation.

**Réclamation**
Client → `/contact` ou `/livraison-retours` → message enregistré →
back-office *Retours* → décision *approuver* / *refuser* → statut répercuté.

**Atelier**
Visiteur → `/ateliers` → fiche atelier → réservation (nb de places, contact) →
place enregistrée, e-mail de confirmation → back-office : la réservation
apparaît, l'admin confirme.

**Annulation**
Admin → *Commandes* → *Annuler* → le stock des articles est **rendu
automatiquement** par la base.

---

## 10. Ce qui fonctionne, et ce qui attend le propriétaire

### 10.1 Ce qui est opérationnel et vérifié

- Boutique, panier, tunnel de commande, codes promo, compte client, suivi de
  commande.
- Back-office complet (13 écrans) relié à la base réelle.
- Sitemap et robots dynamiques.
- Sécurité : CSRF, JWT httpOnly, bcrypt, limitation de débit, Helmet.
- Qualité logicielle mesurée : **0 erreur TypeScript**, **0 erreur ESLint**,
  **255 tests frontend + 171 tests backend** au vert, build de production OK.

### 10.2 Ce que seul le propriétaire peut fournir

1. **Informations légales** : raison sociale, forme juridique, capital, registre
   de commerce, identifiant fiscal, adresse du siège, hébergeur, contact
   « données personnelles ». Ils sont lus depuis un seul fichier de
   configuration et s'afficheront dès qu'ils seront renseignés.
2. **Conditions commerciales** : zones desservies, délais, frais, politique de
   retour. Les frais et le seuil de gratuité sont déjà réglables dans
   *Paramètres → Livraison*.
3. **Validation juridique** des mentions légales, CGV et politique de
   confidentialité : le texte est rédigé, il doit être relu par un juriste.
4. **Comptes techniques** : clés Supabase, Paymee, SMTP, Cloudinary, et la
   chaîne `DATABASE_URL` pour rejouer les migrations et les imports.

### 10.3 Ce qui reste à brancher (technique, non bloquant)

- **SMS** : le service existe mais n'est pas relié à un opérateur (TODO Twilio) ;
  les envois sont journalisés, pas expédiés.
- **Onglet « Mouvement clients »** : les paniers abandonnés et les clients
  indécis s'affichent proprement mais restent souvent vides, car le calcul
  correspondant n'est pas encore produit par l'API.
- **Écran Analyse** : les routes `/api/analytics/*` fonctionnent, mais l'écran
  du back-office s'appuie sur une autre route ; les deux mériteraient d'être
  unifiées.
- **Tests hérités** sous `backend/src/__tests__` : ils ciblaient MongoDB et ne
  font pas partie de la suite exécutée ; à supprimer ou réécrire.

---

## 11. Conclusion : l'idée du site, en trois temps

1. **Un catalogue qui se raconte.** Chaque bocal a une région, un poids, une
   liste d'ingrédients, parfois un visage. La fiche produit est une étiquette
   augmentée, pas une annonce.
2. **Un outil de gestion sérieux derrière.** Le propriétaire voit en une seconde
   son chiffre d'affaires, son stock critique, ses paniers abandonnés, son retour
   sur dépense publicitaire ; il agit depuis le même écran.
3. **Une posture.** Pas de faux avis, pas de fausses mentions légales, pas de
   cookie posé sans accord, pas de donnée privée en cache. Le site préfère
   afficher moins que de promettre à tort — c'est exactement ce que « terroir »
   devrait vouloir dire en ligne.
