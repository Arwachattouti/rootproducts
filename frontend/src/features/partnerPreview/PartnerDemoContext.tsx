import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ProductTraceability } from './traceability';

/** État de démonstration en mémoire uniquement, remis à zéro au rechargement. */
export type ApplicationStatus = 'new' | 'discussion' | 'approved' | 'refused' | 'contracted';
export type ReviewStatus = 'draft' | 'submitted' | 'approved' | 'refused';
export type ShippingMode = 'root' | 'producer';

export interface ExampleProduct {
  name: string;
  photoName: string;
}

export interface ApplicationInput {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  locality: string;
  fiscalNumber: string;
  fiscalDocumentName: string;
  categories: string;
  examples: ExampleProduct[];
  capacity: string;
  preparationDelay: string;
  shippingMode: ShippingMode;
  social: string;
  accepted: boolean;
  website: string;
}

export interface DemoApplication extends ApplicationInput {
  id: string;
  status: ApplicationStatus;
  createdAt: string;
  refusalReason: string;
  checklist: { identity: boolean; fiscal: boolean; products: boolean };
  notifications: string[];
}

export interface ProductDraft {
  id: string;
  name: string;
  category: string;
  description: string;
  price: string;
  variations: string;
  stockOwner: ShippingMode;
  stock: string;
  origin: string;
  imageName: string;
  /** Photo de l'exemple uniquement en mémoire dans l'onglet, jamais envoyée. */
  imageFile?: File;
  imageAlt: string;
  traceability: ProductTraceability;
  status: ReviewStatus;
  refusalReason: string;
}

export interface WorkshopDraft {
  id: string;
  title: string;
  date: string;
  locality: string;
  duration: string;
  capacity: string;
  price: string;
  status: ReviewStatus;
  refusalReason: string;
}

export interface PortraitDraft {
  name: string;
  locality: string;
  specialty: string;
  history: string;
  season: string;
  photoName: string;
  photoAlt: string;
  status: ReviewStatus;
  refusalReason: string;
}

interface DemoOrder {
  id: string;
  product: string;
  quantity: number;
  fulfilledBy: ShippingMode;
  status: 'preparing' | 'ready';
  tracking: string;
}

interface DemoContextValue {
  applications: DemoApplication[];
  products: ProductDraft[];
  workshops: WorkshopDraft[];
  portrait: PortraitDraft;
  orders: DemoOrder[];
  submitApplication: (input: ApplicationInput) => void;
  changeApplication: (id: string, status: ApplicationStatus, note?: string) => void;
  toggleChecklist: (id: string, item: keyof DemoApplication['checklist']) => void;
  saveProduct: (product: ProductDraft) => void;
  saveWorkshop: (workshop: WorkshopDraft) => void;
  savePortrait: (portrait: PortraitDraft) => void;
  updateOrder: (id: string, update: Partial<Pick<DemoOrder, 'status' | 'tracking'>>) => void;
}

const fakeApplication: DemoApplication = {
  id: 'APERCU-001',
  businessName: 'Coopérative fictive du terroir',
  contactName: 'Personne fictive',
  email: 'exemple@exemple.invalid',
  phone: '00 000 000',
  locality: 'Commune fictive',
  fiscalNumber: '',
  fiscalDocumentName: '',
  categories: 'Huiles et condiments',
  examples: [{ name: 'Produit fictif', photoName: 'photo-exemple.jpg' }],
  capacity: 'Exemple : petite série',
  preparationDelay: '',
  shippingMode: 'root',
  social: '',
  accepted: true,
  website: '',
  status: 'new',
  createdAt: new Date().toISOString(),
  refusalReason: '',
  checklist: { identity: false, fiscal: false, products: false },
  notifications: ['Accusé de réception simulé, aucun e-mail envoyé.'],
};

const initialPortrait: PortraitDraft = {
  name: 'Producteur fictif',
  locality: 'Commune fictive',
  specialty: 'Savoir-faire à renseigner',
  history: '',
  season: '',
  photoName: '',
  photoAlt: '',
  status: 'draft',
  refusalReason: '',
};

const PartnerDemoContext = createContext<DemoContextValue | null>(null);

export const PartnerDemoProvider = ({ children }: { children: ReactNode }) => {
  const [applications, setApplications] = useState<DemoApplication[]>([fakeApplication]);
  const [products, setProducts] = useState<ProductDraft[]>([]);
  const [workshops, setWorkshops] = useState<WorkshopDraft[]>([]);
  const [portrait, setPortrait] = useState<PortraitDraft>(initialPortrait);
  const [orders, setOrders] = useState<DemoOrder[]>([{
    id: 'COMMANDE-FICTIVE-001',
    product: 'Produit fictif',
    quantity: 2,
    fulfilledBy: 'producer',
    status: 'preparing',
    tracking: '',
  }, {
    id: 'COMMANDE-FICTIVE-002',
    product: 'Autre produit fictif',
    quantity: 1,
    fulfilledBy: 'root',
    status: 'preparing',
    tracking: '',
  }]);

  const submitApplication = (input: ApplicationInput) => {
    // Honeypot : même réponse visible mais rien n'est conservé.
    if (input.website.trim()) return;
    const application: DemoApplication = {
      ...input,
      id: `APERCU-${Date.now()}`,
      status: 'new',
      createdAt: new Date().toISOString(),
      refusalReason: '',
      checklist: { identity: false, fiscal: false, products: false },
      notifications: ['Accusé de réception simulé, aucun e-mail envoyé.'],
    };
    setApplications((current) => [application, ...current]);
  };

  const changeApplication = (id: string, status: ApplicationStatus, note = '') => {
    setApplications((current) => current.map((item) => {
      if (item.id !== id) return item;
      const message = status === 'refused'
        ? `Refus simulé : ${note}`
        : status === 'discussion'
          ? `Demande de complément simulée : ${note || 'À préciser'}`
          : status === 'approved'
            ? 'Approbation simulée : compte producteur et portrait brouillon.'
            : status === 'contracted'
              ? 'Contractualisation simulée.'
              : 'Statut modifié dans la simulation.';
      return { ...item, status, refusalReason: status === 'refused' ? note : item.refusalReason, notifications: [...item.notifications, message] };
    }));
    if (status === 'approved') {
      const application = applications.find((item) => item.id === id);
      if (application) setPortrait({ ...initialPortrait, name: application.businessName, locality: application.locality, specialty: application.categories });
    }
  };

  const toggleChecklist = (id: string, item: keyof DemoApplication['checklist']) => setApplications((current) => current.map((application) =>
    application.id === id ? { ...application, checklist: { ...application.checklist, [item]: !application.checklist[item] } } : application,
  ));

  const saveProduct = (product: ProductDraft) => setProducts((current) => {
    const found = current.some((item) => item.id === product.id);
    return found ? current.map((item) => item.id === product.id ? product : item) : [...current, product];
  });
  const saveWorkshop = (workshop: WorkshopDraft) => setWorkshops((current) => {
    const found = current.some((item) => item.id === workshop.id);
    return found ? current.map((item) => item.id === workshop.id ? workshop : item) : [...current, workshop];
  });
  const updateOrder = (id: string, update: Partial<Pick<DemoOrder, 'status' | 'tracking'>>) =>
    setOrders((current) => current.map((order) => order.id === id ? { ...order, ...update } : order));

  return <PartnerDemoContext.Provider value={{
    applications, products, workshops, portrait, orders,
    submitApplication, changeApplication, toggleChecklist, saveProduct, saveWorkshop, savePortrait: setPortrait, updateOrder,
  }}>{children}</PartnerDemoContext.Provider>;
};

// Le catalogue peut être monté sans fournisseur dans les tests ou hors maquette.
// eslint-disable-next-line react-refresh/only-export-components
export const useOptionalPartnerDemo = (): DemoContextValue | null => useContext(PartnerDemoContext);

// Le hook et le fournisseur partagent volontairement le contexte de cette maquette.
// eslint-disable-next-line react-refresh/only-export-components
export const usePartnerDemo = (): DemoContextValue => {
  const context = useContext(PartnerDemoContext);
  if (!context) throw new Error('Le contexte de prévisualisation est indisponible.');
  return context;
};
