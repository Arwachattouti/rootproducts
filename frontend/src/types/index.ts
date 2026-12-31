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

export interface Review {
  _id?: string;
  user: string;
  name: string;
  rating: number;
  comment: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id?: string;
  _id: string;
  /** Référence interne (facultative) — utilisée par le back-office. */
  sku?: string;
  name: string;
  description: string;
  price?: number;
  originalPrice?: number;
  images: string[];
  category: string;
  brand?: string;
  countInStock?: number;
  weight?: string;
  variations?: Variation[];
  seo?: SEO;
  ingredients: string[];
  benefits: string[];
  origin: string;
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

export type CatalogSort = 'default' | 'name' | 'price-asc' | 'price-desc';
export interface CatalogFilters {
  search?: string;
  category?: string;
  inStock?: boolean;
  discounted?: boolean;
  maxPrice?: number;
  sortBy?: CatalogSort;
  page?: number;
  limit?: number;
}
export interface CatalogPage {
  data: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
  maxPrice: number | null;
}

export interface CartItem {
  product: Product;
  quantity: number;
  variationId?: string | null;
}

export interface Cart {
  id?: string;
  _id?: string;
  items: CartItem[];
  /** Lignes stockées mais non hydratables ; aucune n'est supprimée sur GET. */
  unavailableItemsCount: number;
}

export interface CreateOrderRequest {
  items: Array<{ product: string; quantity: number; variationId?: string }>;
  shippingAddress: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  couponCode?: string;
  idempotencyKey: string;
  expectedTotalMillimes: number;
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
  title: string;
  category: 'Nutrition' | 'Culture' | 'Jardinage' | 'Cuisine' | 'Technique';
  author: string;
  date: string | null;
  updatedAt?: string;
  readTime: string;
  image: string;
  excerpt: string;
  content?: string; 
  tags: string[];
}
export interface OrderedItem {
  product: string;
  name: string;
  quantity: number;
  price: number;
  image?: string;
  variationId?: string | null;
  variationWeight?: string | null;
}

export interface Order {
  id?: string;
  _id: string;
  orderNumber?: number | null;
  isDemo?: boolean;
  user?: string | User;
  items: OrderedItem[];
  total: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  paymentMethod?: 'cod' | 'card' | 'bank';
  paymentStatus?: 'pending' | 'collected';
  createdAt: string;
  updatedAt: string;
  trackingNumber?: string;
  notes?: string;
  shippingAddress: {
    street?: string;
    city: string;
    postalCode: string;
    country: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  };
  couponCode?: string;
  discountApplied?: number;
  shippingCost?: number;
  wasReplayed?: boolean;
}

export interface User {
 id?: string;    
  _id?: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?:string;
  role: 'admin' | 'customer';
  isActive: boolean;
  createdAt: Date;
  lastLogin?: Date;
  address?: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
  };
}

/** Les champs d'identification ne sont pas modifiables depuis le profil. */
export interface ProfileUpdate {
  firstName?: string;
  lastName?: string;
  phone?: string;
  address?: Partial<NonNullable<User['address']>>;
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
      metricDate: string;
      spend: number;
      impressions: number;
      clicks: number;
      orders: number;
      revenue: number;
      roas: number;
      cpm: number;
      ctr: number;
      cpc: number;
      cpa: number;
      cr: number;
    } | null;
  alerts: {
    badRoas: boolean | null;
    highAbandonment?: boolean;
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
  categoryDistribution?: {
    name: string;
    value: number;
  }[];
  abandonmentRate: number;
  undecidedCustomers?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    acquisitionSource: string;
  }[];
  abandonedCarts?: {
    id: string;
    user: {
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
    };
    total: number;
    date: string;
  }[];
}

export interface Settings {
  _id?: string;
  siteName: string;
  siteDescription: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  emailNotifications: boolean;
  orderNotifications: boolean;
  stockAlerts: boolean;
  newsletterEnabled: boolean;
  freeShippingThreshold: number;
  standardShippingCost: number;
  expressShippingCost: number | null;
  acceptCreditCards: boolean;
  acceptPaypal: boolean;
  acceptBankTransfer: boolean;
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
  /** Vrai uniquement lorsque le producteur est identifié comme vendeur partenaire. */
  isPartnerSeller?: boolean;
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
