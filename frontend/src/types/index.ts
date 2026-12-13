declare module '*.jpg';
declare module '*.jpeg';
declare module '*.png';
declare module '*.svg';
declare module '*.webp';

export interface Variation {
  _id?: string;
  weight: string;
  price: number;
  countInStock: number;
  originalPrice?: number;
}

export interface SEO {
  title?: string;
  description?: string;
  keywords?: string[];
}

/** Avis public : uniquement des avis vérifiés et approuvés. */
export interface Review {
  _id?: string;
  id?: string;
  user: string;
  name: string;
  rating: number;
  comment: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Avis dans la file de modération (back-office). */
export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  orderId: string;
  rating: number;
  comment: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  moderatedAt?: string | null;
  rejectionReason?: string | null;
  productName?: string;
  userName?: string;
  userEmail?: string;
  /** Référence courte de la commande qui prouve l'achat (null si introuvable). */
  orderNumber?: string | null;
}

export interface Product {
  _id: string;
  /** Référence interne (facultative) — utilisée par le back-office. */
  sku?: string;
  /**
   * P1-22 : identifiant d'URL lisible (`/product/huile-olive`) renseigné en
   * base par le back-office. Absent → on retombe sur `_id`, jamais sur un
   * slug calculé côté navigateur (celui du serveur ferait doublon).
   */
  slug?: string;
  name: string;
  description: string;
  price?: number;
  originalPrice?: number;
  images: string[];
  category: string;
  countInStock?: number;
  weight?: string;
  /**
   * P1-7 : informations déclarées par le producteur. `null`/absent = non
   * renseigné, et la fiche n'affiche alors rien du tout (aucune valeur par
   * défaut du type « sans allergène »).
   */
  allergens?: string | null;
  storage?: string | null;
  bestBefore?: string | null;
  variations?: Variation[];
  seo?: SEO;
  ingredients: string[];
  benefits: string[];
  origin: string;
  /** Marque ou maison productrice (facultative, saisie en back-office). */
  brand?: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  reviews?: Review[];
  rating: number;
  reviewCount: number;
  /** Producteur auquel la fiche est rattachée (renseigné par le back-office). */
  producerId?: string | null;
  isDemo?: boolean;
}

export interface CartItem {
  /** Le produit peut manquer si l'article a été supprimé du catalogue. */
  product: Product;
  quantity: number;
  /** Variante choisie (poids, format) quand le produit en propose. */
  variationId?: string | null;
}

/** Réponse de `GET /api/cart` : le panier d'un utilisateur authentifié. */
export interface Cart {
  _id?: string;
  id?: string;
  user?: string;
  items: CartItem[];
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
  };
}

export interface BlogPost {
  _id: string;
  /** P1-22 : slug d'URL renseigné en base (`/journal/<slug>`). */
  slug?: string;
  title: string;
  category: 'Nutrition' | 'Culture' | 'Jardinage' | 'Cuisine' | 'Technique';
  author: string;
  date: string;
  updatedAt?: string;
  readTime: string;
  image: string;
  excerpt: string;
  content?: string; 
  tags: string[];
}
/** Ligne de commande telle que l'API la renvoie (instantané du produit). */
export interface OrderItem {
  /** Identifiant du produit commandé (chaîne côté API). */
  product?: string;
  name?: string;
  quantity: number;
  price?: number;
  image?: string;
  variationId?: string;
  _id?: string;
}

export interface Order {
  id?: string;
  _id?: string;
  user?: string | User;
  items: OrderItem[];
  total: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  paymentMethod?: 'cod' | 'card' | 'bank';
  paymentStatus?: 'pending' | 'collected';
  createdAt: string | Date;
  updatedAt?: string | Date;
  trackingNumber?: string;
  notes?: string;
  shippingAddress?: {
    street?: string;
    city: string;
    /** Gouvernorat (liste fermée des 24) — absent des commandes antérieures. */
    governorate?: string;
    postalCode: string;
    country: string;
  };
  /** Destinataire réel, quand il diffère du titulaire du compte. */
  customerName?: string;
  customerPhone?: string;
  /** Frais de livraison réellement facturés (0 = offerts). */
  shippingCost?: number;
  shippingMethod?: 'standard' | 'express';
  couponCode?: string;
  discountApplied?: number;
}

export interface User {
 id?: string;    
  _id?: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?:string;
  role: 'admin' | 'customer';
  isActive: boolean;
  createdAt: Date;
  lastLogin?: Date;
  /**
   * Adresse du carnet de commandes (une seule par compte aujourd'hui).
   * `governorate` a été ajouté au lot 12 : sans lui, le tunnel ne pouvait pas
   * préremplir le gouvernorat exigé depuis P0-2, donc l'adresse enregistrée
   * n'était jamais réutilisable d'une commande à l'autre.
   */
  address?: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
    governorate?: string;
  };
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  /** Obligatoire : seul moyen de joindre le client pour la livraison. */
  phone: string;
  confirmPassword: string;
}

export interface Message {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'pending' | 'read' | 'replied';
  createdAt: string;
  updatedAt: string;
}

/** Ligne de `GET /api/marketing` : métriques publicitaires d'une journée. */
export interface MarketingMetrics {
  id?: string;
  date?: string;
  metricDate?: string;
  spend: number;
  impressions: number;
  clicks: number;
  orders: number;
  revenue: number;
  cpm?: number;
  ctr?: number;
  cpc?: number;
  cr?: number;
  conversionRate?: number;
  roas?: number;
  cpa?: number;
}

/** Corps accepté par `POST /api/marketing` (valeurs brutes de la journée). */
export interface MarketingPayload {
  date?: string;
  spend: number;
  impressions: number;
  clicks: number;
  orders: number;
  revenue: number;
}

/** Réponse de `GET /api/analytics/summary`. */
export interface AnalyticsSummary {
  period?: { days: number; since: string };
  totalVisits: number;
  uniqueVisitors: number;
  totalOrders: number;
  paidOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  conversionRate: number;
  newUsers: number;
  graph: { date: string; views: number; visitors: number; revenue: number; orders: number }[];
  topProducts: { id: string; name: string; image: string; quantity: number; revenue: number }[];
}

/** Réponse de `GET /api/analytics/realtime`. */
export interface RealTimeVisitors {
  activeVisitors: number;
  views: number;
  windowMinutes: number;
  pages: { path: string; views: number; visitors: number }[];
}

/** Ligne de `GET /api/analytics/pages`. */
export interface TopPage {
  path: string;
  views: number;
  visitors: number;
}

export interface AdminStats {
  totalRevenue: number;
  revenueToday: number;
  revenueYesterday: number;
  revenueWeek: number;
  totalOrdersToday: number;
  totalOrders: number;
  avgOrderValue: number;
  conversionRate: number;
  newCustomers: number;
  recurringCustomers: number;
  ltv: number;
  visitorsToday: number;
    revenueGrowth: number;
    ordersGrowth: number;
    customersGrowth: number;
    avgOrderGrowth: number;
    newUsersCount: number;
    salesHistory: { date: string; revenue: number }[];
    marketing: {
      spend: number;
      roas: number;
      cpm: number;
      ctr: number;
      cpc: number;
      cr: number;
    };
  alerts: {
    badRoas: boolean;
    /** Panier en cours non modifié depuis 24 h (au moins 3). */
    highAbandonment: boolean;
    /** Plus de la moitié des commandes attendent une confirmation (au moins 3). */
    highPendingOrders: boolean;
  };
  recentOrders: {
    id: string;
    user: {
      name: string;
    };
    createdAt: string;
    total: number;
    status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  }[];
  topProducts: {
    product: {
      _id: string;
      name: string;
    };
    sales: number;
    revenue: number;
  }[];
  categoryDistribution: {
    name: string;
    value: number;
  }[];
  abandonmentRate: number;
  /**
   * P2-1 : paniers réellement en cours, lus dans la table `carts` (jamais
   * renvoyés avant ce correctif : l'écran affichait « zéro panier abandonné »
   * en permanence). `user` peut être `null` si le compte a été supprimé.
   */
  openCarts: {
    id: string;
    userId: string;
    updatedAt: string;
    itemCount: number;
    total: number;
    user: {
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
    } | null;
  }[];
  /** Commandes en attente de confirmation (ce n'était pas des paniers). */
  pendingOrdersCount: number;
}

export interface Settings {
  _id?: string;
  siteName: string;
  siteDescription: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  /**
   * P2-8 : ces trois réglages existent en base mais ne sont lus par aucun
   * service d'envoi. L'écran de réglages ne les affiche plus comme des
   * interrupteurs : il montre l'état réel renvoyé par
   * `GET /api/settings/notifications`.
   */
  emailNotifications?: boolean;
  orderNotifications?: boolean;
  stockAlerts?: boolean;
  newsletterEnabled: boolean;
  freeShippingThreshold: number;
  standardShippingCost: number;
  expressShippingCost: number;
  /**
   * Champs hérités : ils existent encore en base mais ne pilotent plus rien.
   * Le tunnel n'affiche que le paiement à la livraison (aucun prestataire en
   * ligne n'est configuré). Voir AdminSettings, onglet Paiement.
   */
  acceptCreditCards?: boolean;
  acceptPaypal?: boolean;
  acceptBankTransfer?: boolean;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  twoFactorAuth: boolean;
  sessionTimeout: number;
  passwordPolicy: string;
}

export interface Coupon {
  _id?: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderValue: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt?: string;
}



// --------------------------- Producteurs partenaires ---------------------------

/** Producteur tel que l'API publique le renvoie (champs snake→camel déjà convertis). */
export interface Producer {
  id: string;
  _id?: string;
  slug: string;
  name: string;
  locality: string;
  specialty: string;
  history: string;
  season?: string | null;
  photoUrl?: string | null;
  photoAlt?: string | null;
  /** Renseigné uniquement si le producteur a accepté d'être contacté. */
  contactEmail?: string | null;
  contactPublic?: boolean;
  status: 'draft' | 'published';
  displayOrder?: number;
  productIds?: string[];
}

export interface ProducerPayload {
  slug?: string;
  name: string;
  locality: string;
  specialty: string;
  history: string;
  season?: string | null;
  photoUrl?: string | null;
  photoAlt?: string | null;
  contactEmail?: string | null;
  contactPublic?: boolean;
  status?: 'draft' | 'published';
  displayOrder?: number;
  productIds?: string[];
}

// ------------------------------ Ateliers datés --------------------------------

export interface Workshop {
  id: string;
  _id?: string;
  slug: string;
  title: string;
  summary?: string | null;
  description?: string | null;
  photoUrl?: string | null;
  photoAlt?: string | null;
  location: string;
  durationMinutes: number;
  price: number;
  startsAt: string;
  capacity: number;
  producerId?: string | null;
  producer?: Pick<Producer, 'id' | 'slug' | 'name' | 'locality' | 'specialty'> | null;
  status: 'draft' | 'published' | 'cancelled';
  seatsTaken: number;
  seatsLeft: number;
}

export interface WorkshopPayload {
  slug?: string;
  title: string;
  summary?: string;
  description?: string;
  photoUrl?: string | null;
  photoAlt?: string | null;
  location: string;
  durationMinutes: number;
  price: number;
  startsAt: string;
  capacity: number;
  producerId?: string | null;
  status?: 'draft' | 'published' | 'cancelled';
}

export interface WorkshopBooking {
  id: string;
  workshopId: string;
  name: string;
  email: string;
  phone?: string | null;
  seats: number;
  message?: string | null;
  status: 'pending' | 'confirmed' | 'cancelled';
  createdAt?: string;
  workshop?: Pick<Workshop, 'id' | 'slug' | 'title' | 'startsAt' | 'capacity' | 'price'> | null;
}

export interface BookingPayload {
  name: string;
  email: string;
  phone?: string;
  seats: number;
  message?: string;
}
