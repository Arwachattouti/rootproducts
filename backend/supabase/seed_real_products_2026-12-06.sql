-- =====================================================================
-- Catalogue réel ROOT history — import initial (17 produits)
-- Source : Google Sheet « Root_products » (onglet « Produits », lignes 5-21)
-- Généré le 2026-12-06 à partir des données fournies par le propriétaire.
-- ---------------------------------------------------------------------
-- STATUT : APPLIQUÉ le 2026-12-06 avec validation du propriétaire
-- (import en base, notes à 0, produits sans image acceptés tels quels).
-- Idempotent : ON CONFLICT (name) DO NOTHING (relançable sans doublon).
--
-- Arbitrages appliqués (à confirmer) :
--  * Ligne « testt » (id 18 du sheet) exclue (donnée de test).
--  * rating / review_count mis à 0 : les valeurs du sheet (ex. 4.5 / 50)
--    sont des estimations, pas des avis clients vérifiés (audit G-01).
--  * Produits 15 (Banadhej) et 16 (Laurier) : le sheet référence des
--    chemins locaux /images/... absents du dépôt → images = [] pour
--    l'instant (commentaires ci-dessous avec les chemins d'origine).
--  * Produit 12 (Huile de lentisque) : aucune image dans le sheet → [].
--  * Catégories conservées telles quelles depuis le sheet ; l'alignement
--    avec les filtres du frontend est un correctif séparé (vague 2).
-- =====================================================================

insert into public.products
  (name, description, price, category, images, count_in_stock,
   benefits, ingredients, weight, origin, rating, review_count, is_demo, slug)
values
  (
    'Corète finement moulue (Mloukhia)',
    'La corète potagère (Corchorus olitorius), appelée aussi mloukhia, est une plante originaire d''Inde, largement cultivée et consommée en Afrique et en Asie pour ses qualités culinaires et nutritionnelles. Notre variété est cultivée au Cap Bon, en Tunisie, notamment dans la région de Soliman depuis les années 1900. Cette région se distingue par des conditions climatiques favorables et un sol adapté, contribuant à la qualité exceptionnelle et à la saveur authentique de sa production.',
    8.500, 'poudre',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769932389/mou5iya_b0vw1r.webp", "https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769932478/mlou5iya2_ryxquj.webp", "https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417859/mlou5iya_hhyiny.jpg"]'::jsonb,
    20,
    '["Riche en vitamines", "100% Naturel", "Sans conservateurs"]'::jsonb,
    '["Poudre de corète (mloukhia)", "Huile d''olive", "Ail", "Viande (bœuf, agneau ou poulet)", "Oignon (facultatif)", "Concentré de tomate (selon les régions)", "Épices : Coriandre moulue, Carvi, Piment (facultatif)", "Sel", "Eau"]'::jsonb,
    '250g', 'Soliman, Tunisie', 0, 0, false, 'corete-finement-moulue-mloukhia'
  ),
  (
    'Harissa traditionnelle à la vapeur',
    'La harissa traditionnelle du Cap-Bon, en Tunisie, est une préparation artisanale reconnue pour sa qualité et son authenticité. Elle est élaborée à partir de piments rouges de ferme et d''huile d''olive, puis cuite à la vapeur pour développer une saveur raffinée, à la fois épicée, parfumée et douce en bouche. 100 % naturelle, elle est sans conservateurs, additifs ni colorants, garantissant un produit pur et sain. Sa texture onctueuse et savoureuse en fait un condiment idéal pour rehausser les plats, sandwiches et salades, apportant à chaque préparation un goût authentique et généreux.',
    8.000, 'condiments',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417734/hrissa2_zaythj.png", "https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417711/hrissa_yzrufx.jpg"]'::jsonb,
    10,
    '["Riche en vitamines", "100% Naturel", "Sans conservateurs"]'::jsonb,
    '["Ingrédients non spécifiés (À mettre à jour)"]'::jsonb,
    '250g', 'Nabeul, Tunisie', 0, 0, false, 'harissa-traditionnelle-a-la-vapeur'
  ),
  (
    'Confiture aux agrumes',
    'Découvrez une confiture artisanale 100 % naturelle, préparée à partir d''agrumes soigneusement sélectionnés, dont des mandarines juteuses et de l''orange bergamote parfumée. Sans conservateurs ni additifs, elle offre une saveur authentique, douce et légèrement acidulée, idéale pour accompagner vos tartines, pâtisseries ou yaourts. Sa texture onctueuse et généreuse fait de chaque cuillerée un véritable plaisir fruité, rappelant le goût pur des fruits fraîchement récoltés.',
    8.000, 'confiture',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417678/confiture_ybm9qc.png"]'::jsonb,
    25,
    '["Source exceptionnelle de fibres pour le transit", "Riche en calcium, magnésium et fer", "Énergie naturelle durable pour les sportifs"]'::jsonb,
    '["100% Figues séchées naturellement au soleil"]'::jsonb,
    '250g', 'Nabeul, Tunisie', 0, 0, false, 'confiture-aux-agrumes'
  ),
  (
    'Couscous complet de blé dur',
    '100 % semoule complète de blé dur, cultivée dans la région de Béja, au nord-ouest de la Tunisie.',
    5.000, 'graines',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417855/couscous2_wlkcht.png", "https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417710/couscous1_wgxbut.png"]'::jsonb,
    10,
    '["Riche en vitamines", "100% Naturel", "Sans conservateurs"]'::jsonb,
    '["Ingrédients non spécifiés (À mettre à jour)"]'::jsonb,
    '500g', 'Béja, Tunisie', 0, 0, false, 'couscous-complet-de-ble-dur'
  ),
  (
    'Miel naturel extra',
    'Un miel d''exception récolté au cœur des vergers du nord ouest de la Tunisie. Sa texture onctueuse et son parfum floral délicat révèlent toute la richesse du terroir tunisien. 100% naturel, sans sucre ajouté.',
    60.000, 'miel',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417933/miel1_n7gzw7.png"]'::jsonb,
    15,
    '["Apaisant naturel reconnu pour favoriser le sommeil", "Riche en antioxydants et oligo-éléments", "Aide à la digestion et renforce le système immunitaire"]'::jsonb,
    '["100% Miel de fleurs d''oranger naturel"]'::jsonb,
    '500g', 'Béja, Tunisie', 0, 0, false, 'miel-naturel-extra'
  ),
  (
    'Sauce pesto artisanale',
    'Découvrez un pesto artisanal 100 % naturel, préparé à partir de basilic frais, d''huile d''olive extra vierge, de pignons de pin et de parmesan pour une saveur riche et authentique.',
    15.000, 'sauce',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417940/pesto1_cgjz8y.png", "https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417928/pesto2_cmh6me.png"]'::jsonb,
    25,
    '["100 % naturel", "Riche en saveur", "Sans conservateurs"]'::jsonb,
    '["Basilic frais, huile d''olive extra vierge, pignons de pin, parmesan, sel"]'::jsonb,
    '250g', 'Tunis', 0, 0, false, 'sauce-pesto-artisanale'
  ),
  (
    'Café turc aux agrumes',
    'Un café turc d''exception, issu de grains 100 % Arabica, torréfiés avec soin et finement moulus selon la tradition. Son arôme naturel d''agrumes apporte une touche de fraîcheur élégante qui sublime la richesse du café. Une expérience sensorielle unique, idéale pour les amateurs de cafés raffinés et originaux.',
    8.000, 'poudre',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417609/cafee_te0p73.jpg", "https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417627/graine_behfff.jpg"]'::jsonb,
    40,
    '["Saveur chaleureuse et épicée", "Stimulant naturel", "Arôme réconfortant"]'::jsonb,
    '["Grains de café torréfiés", "Cannelle moulue"]'::jsonb,
    '150g', 'Tunisie', 0, 0, false, 'cafe-turc-aux-agrumes'
  ),
  (
    'Hlalem traditionnel tunisien',
    'Le Hlalem (ou Hlelem) est une soupe tunisienne traditionnelle préparée à base de petites pâtes faites maison en semoule, mijotées dans un bouillon parfumé aux légumes, pois chiches, lentilles et épices comme la coriandre et le fenouil. Riche et réconfortante, elle est souvent cuisinée avec de la viande d''agneau ou des fèves, typique de la cuisine nord-africaine.',
    10.000, 'graines',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417665/hlalem2_ktciq8.jpg", "https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769417717/hlalem1_kmfoc3.png"]'::jsonb,
    20,
    '["Plat traditionnel tunisien", "Riche et nourrissant", "Recette artisanale"]'::jsonb,
    '["Semoule", "Pois chiches", "Lentilles", "Légumes", "Épices (coriandre, fenouil)", "Viande d''agneau (optionnelle)"]'::jsonb,
    '500g', 'Soliman, Nabeul, Tunisie', 0, 0, false, 'hlalem-traditionnel-tunisien'
  ),
  (
    'Nwasser tunisien traditionnel',
    'Le nwasser est une pâte alimentaire traditionnelle tunisienne, préparée à base de semoule de blé dur finement travaillée et séchée artisanalement. Très apprécié dans les plats festifs et familiaux, le nwasser est reconnu pour sa texture légère et sa capacité à absorber les saveurs des sauces. Notre nwasser est produit de manière artisanale en Tunisie, garantissant une qualité authentique et un goût traditionnel.',
    6.800, 'pâtes traditionnelles',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769937310/images/ah2ojua74yfyedbbau0t.webp"]'::jsonb,
    15,
    '["Produit artisanal", "Riche en glucides complexes", "Sans additifs ni conservateurs"]'::jsonb,
    '["Semoule de blé dur", "Eau", "Sel"]'::jsonb,
    '500g', 'Tunisie', 0, 0, false, 'nwasser-tunisien-traditionnel'
  ),
  (
    'Verveine séchée naturelle',
    'La verveine est une plante aromatique reconnue pour ses propriétés apaisantes et digestives. Cultivée et récoltée de manière artisanale en Tunisie, puis séchée naturellement afin de préserver ses arômes et ses bienfaits, notre verveine offre une infusion délicate au goût frais et citronné, idéale pour la détente et le bien-être quotidien.',
    5.200, 'plantes aromatiques',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769936555/images/qwcgylrxyggarrgb3cpz.jpg"]'::jsonb,
    20,
    '["Effet apaisant", "Favorise la digestion", "100% naturelle"]'::jsonb,
    '["Feuilles de verveine séchées"]'::jsonb,
    '50g', 'Tunisie', 0, 0, false, 'verveine-sechee-naturelle'
  ),
  (
    'Eau florale de lavande',
    'Les eaux florales, aussi appelées hydrolats, sont obtenues par distillation artisanale de fleurs soigneusement sélectionnées. Utilisées aussi bien en cosmétique qu''en bien-être, elles sont reconnues pour leurs propriétés apaisantes, tonifiantes et purifiantes. Nos eaux florales sont produites en Tunisie selon des méthodes traditionnelles, sans alcool ni additifs.',
    10.000, 'kit',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1769935193/images_zdmhye.jpg"]'::jsonb,
    12,
    '["Sans alcool", "100% naturelle", "Convient à tous types de peau"]'::jsonb,
    '["Hydrolat de fleur (selon la variété)", "Eau distillée"]'::jsonb,
    '200ml', 'Tunisie', 0, 0, false, 'eau-florale-de-lavande'
  ),
  (
    'Huile de lentisque',
    'L''huile de lentisque est une huile végétale rare et précieuse, extraite des fruits du pistachier lentisque (Pistacia lentiscus). Utilisée traditionnellement en Tunisie pour ses vertus thérapeutiques et cosmétiques, elle est reconnue pour ses propriétés anti-inflammatoires, cicatrisantes et purifiantes. Notre huile de lentisque est obtenue par pression artisanale, sans raffinage ni additifs, afin de préserver toutes ses qualités naturelles.',
    18.500, 'huile',
    '[]'::jsonb,
    8,
    '["Anti-inflammatoire naturel", "Cicatrisante et régénérante", "Sans additifs ni conservateurs"]'::jsonb,
    '["Huile de lentisque pure"]'::jsonb,
    '100ml', 'Tunisie', 0, 0, false, 'huile-de-lentisque'
  ),
  (
    'Dattes tunisiennes naturelles',
    'Les dattes tunisiennes sont reconnues pour leur qualité exceptionnelle et leur saveur naturellement sucrée. Récoltées à maturité dans les oasis tunisiennes, elles constituent une source d''énergie naturelle riche en fibres, minéraux et antioxydants. Nos dattes sont soigneusement sélectionnées, sans ajout de sucre ni conservateurs, pour garantir un produit sain et authentique.',
    6.000, 'fruits secs',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1772521782/images/wiyrhc89ooimkx12rj4z.jpg"]'::jsonb,
    25,
    '["Source d''énergie naturelle", "Riche en fibres et minéraux", "Sans sucre ajouté"]'::jsonb,
    '["Dattes 100% naturelles"]'::jsonb,
    '1kg', 'Tozeur, Tunisie', 0, 0, false, 'dattes-tunisiennes-naturelles'
  ),
  (
    'Pain andalous (Gros)',
    'Gros, est une préparation traditionnelle à base de céréales grillées, appréciée pour sa texture croustillante et son goût authentique. Consommé seul, avec du lait ou intégré dans des recettes locales, le kross est une source d''énergie naturelle, préparée selon un savoir-faire artisanal tunisien, sans additifs ni conservateurs.',
    5.500, 'produits céréaliers',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1772568461/images/eicl84j3ai6mce0racfz.jpg"]'::jsonb,
    20,
    '["Texture croustillante", "Source d''énergie naturelle", "Produit traditionnel"]'::jsonb,
    '["Blé dur", "Orge"]'::jsonb,
    '400g', 'Tunisie', 0, 0, false, 'pain-andalous-gros'
  ),
  (
    'Banadhej andalous',
    'Le banadhej est une préparation traditionnelle tunisienne à base de céréales et de graines soigneusement sélectionnées, torréfiées puis moulues selon un savoir-faire artisanal. Apprécié pour sa richesse nutritionnelle et son goût authentique, le banadhej est généralement consommé au petit-déjeuner ou comme collation énergétique, mélangé à de l''huile d''olive, du miel ou de l''eau.',
    7.000, 'produits céréaliers',
    '[]'::jsonb,  -- sheet : /images/banadhej1.jpg, /images/banadhej2.jpg, /images/banadhej3.jpg (fichiers absents du dépôt)
    16,
    '["Riche en nutriments", "Source d''énergie naturelle", "Préparation traditionnelle"]'::jsonb,
    '["Blé dur", "Orge", "Pois chiches", "Graines de sésame", "Épices traditionnelles"]'::jsonb,
    '500g', 'Tunisie', 0, 0, false, 'banadhej-andalous'
  ),
  (
    'Laurier séché naturel',
    'Le laurier est une plante aromatique très utilisée dans la cuisine méditerranéenne pour parfumer les plats et rehausser les saveurs. Séché naturellement afin de conserver ses arômes et ses propriétés, notre laurier est cultivé et récolté en Tunisie selon des méthodes traditionnelles, sans additifs ni conservateurs.',
    3.500, 'plantes aromatiques',
    '[]'::jsonb,  -- sheet : /images/laurier1.jpg, /images/laurier2.jpg, /images/laurier3.jpg (fichiers absents du dépôt)
    30,
    '["Aide à la digestion", "Arôme naturel intense", "100% naturel"]'::jsonb,
    '["Feuilles de laurier séchées"]'::jsonb,
    '30g', 'Tunisie', 0, 0, false, 'laurier-seche-naturel'
  ),
  (
    'Felfel Bar El Abid',
    'Le Felfel Bar El Abid est un piment tunisien traditionnel réputé pour son piquant prononcé et son arôme intense. Séché naturellement au soleil puis moulu ou utilisé entier selon les usages, il est très apprécié dans la cuisine tunisienne pour relever sauces, plats et préparations artisanales. Notre felfel est cultivé et transformé localement, sans additifs ni conservateurs.',
    3.800, 'produit de la saison',
    '["https://res.cloudinary.com/dxk2lvcjy/image/upload/v1772521725/images/dv0miw1wsqcc88nvn4k8.jpg"]'::jsonb,
    28,
    '["Arôme intense", "Piquant naturel", "Produit du terroir tunisien"]'::jsonb,
    '["Piment Bar El Abid séché"]'::jsonb,
    '100g', 'Tunisie', 0, 0, false, 'felfel-bar-el-abid'
  )
on conflict (name) do nothing;

-- Vérification après import :
-- select name, price, category, count_in_stock, is_demo,
--        jsonb_array_length(images) as nb_images
-- from public.products where not is_demo order by name;
