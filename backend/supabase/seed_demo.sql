-- Demonstration catalog only. Every row is marked is_demo and must be verified
-- against real supplier data before launch. No accounts or personal data are seeded.
insert into public.products
  (id,name,description,price,category,images,count_in_stock,weight,origin,benefits,ingredients,brand,is_demo,variations,seo)
values
  ('demo-product-mloukhia','Exemple — Mloukhia séchée','Fiche de démonstration à remplacer par les informations vérifiées du producteur.',18.900,'Épicerie tunisienne','["/images/IMG_9868-480.webp"]',25,'100 g','Tunisie','[]','["Mloukhia"]','RootHistory',true,'[{"weight":"100 g","price":18.9,"countInStock":25}]','{"title":"Exemple — Mloukhia séchée","description":"Fiche de démonstration à compléter."}'),
  ('demo-product-harissa','Exemple — Harissa artisanale','Donnée de démonstration. Vérifier recette, allergènes, poids et producteur avant toute vente.',9.500,'Épicerie tunisienne','["/images/IMG_9868-480.webp"]',18,'180 g','Tunisie','[]','[]','RootHistory',true,'[{"weight":"180 g","price":9.5,"countInStock":18}]','{}'),
  ('demo-product-olive','Exemple — Huile d’olive','Donnée de démonstration. Remplacer par l’origine et les caractéristiques documentées.',32.000,'Produits agricoles','["/images/chajra.jpeg"]',12,'500 ml','Tunisie','[]','[]','RootHistory',true,'[{"weight":"500 ml","price":32,"countInStock":12}]','{}'),
  ('demo-product-dattes','Exemple — Dattes Deglet Nour','Donnée de démonstration. Valider variété, récolte, calibre et conservation auprès du fournisseur.',14.000,'Produits agricoles','["/images/IMG_9868-480.webp"]',30,'500 g','Tunisie','[]','[]','RootHistory',true,'[{"weight":"500 g","price":14,"countInStock":30}]','{}'),
  ('demo-product-romarin','Exemple — Romarin séché','Fiche de démonstration à compléter avec les informations exactes de récolte et de conditionnement.',6.900,'Plantes et herbes','["/images/IMG_9868-480.webp"]',20,'50 g','Tunisie','[]','["Romarin"]','RootHistory',true,'[{"weight":"50 g","price":6.9,"countInStock":20}]','{}'),
  ('demo-product-miel','Exemple — Miel de fleurs','Donnée de démonstration. Ne pas publier sans confirmer producteur, origine florale et analyses disponibles.',28.000,'Produits agricoles','["/images/IMG_9868-480.webp"]',10,'250 g','Tunisie','[]','["Miel"]','RootHistory',true,'[{"weight":"250 g","price":28,"countInStock":10}]','{}')
on conflict (id) do nothing;

-- Synthetic catalogue entries stay as drafts and are not exposed by public APIs.
-- No producer contact information or booking/customer details are fabricated.
insert into public.producers
  (id,slug,name,locality,specialty,history,season,photo_url,photo_alt,contact_email,contact_public,status,display_order)
values
  ('demo-producer-olive','exemple-producteur-olive','Exemple — Producteur d’olives','Localité à confirmer','Olives et huile d’olive','Fiche fictive de démonstration : remplacer par une histoire vérifiée et approuvée avant publication.',null,'/images/chajra.jpeg','Photo illustrative d’olives, fiche de démonstration uniquement.',null,false,'draft',999)
on conflict (id) do nothing;

insert into public.producer_products (producer_id,product_id)
select 'demo-producer-olive', id from public.products where id = 'demo-product-olive'
on conflict (producer_id,product_id) do nothing;

insert into public.workshops
  (id,slug,title,summary,description,photo_url,photo_alt,location,duration_minutes,price,starts_at,capacity,producer_id,status)
values
  ('demo-workshop-terroir','exemple-atelier-terroir','Exemple — Découverte des savoir-faire du terroir','Fiche de démonstration, non réservable.','Contenu fictif à remplacer par un atelier confirmé, son lieu, ses conditions et les informations approuvées par le producteur.','/images/IMG_9868-480.webp','Photographie illustrative d’ingrédients du terroir, atelier de démonstration.','Lieu à confirmer',120,0,now() + interval '90 days',8,'demo-producer-olive','draft')
on conflict (id) do nothing;

insert into public.blog_posts
  (id,title,category,author,read_time,image,excerpt,content,tags,is_published,is_demo)
values
  ('demo-blog-season','Exemple — Cuisiner les produits de saison','Cuisine','Équipe éditoriale','4 min','/images/home-480.webp','Article de démonstration à remplacer par un contenu vérifié.','Exemple éditorial. Ajoutez des conseils relus et adaptés aux produits réellement proposés.','["saison","cuisine"]',false,true),
  ('demo-blog-farmer','Exemple — Portrait d’un producteur','Culture','Équipe éditoriale','5 min','/images/arbre-480.webp','Brouillon : recueillir l’accord et les informations du producteur avant publication.','Contenu fictif de démonstration. À remplacer par un portrait documenté et approuvé.','["producteur","Tunisie"]',false,true)
on conflict (id) do nothing;

insert into public.coupons (id,code,discount_type,discount_value,min_order_value,max_uses,used_count,is_active,is_demo)
values ('demo-coupon-10','DEMO10','percentage',10,30,100,0,false,true),
       ('demo-coupon-5','TEST5','fixed',5,20,50,0,false,true)
on conflict (id) do nothing;

insert into public.store_settings (id) values ('default') on conflict (id) do nothing;
