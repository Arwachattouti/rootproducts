import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute'; // Vérifiez le chemin
import AdminLayout from '../components/AdminLayout'; // Vérifiez le chemin
import { usePageTracker } from '../hooks/usePageTracker';

// Components
import Header from '../components/Header';
import Footer from '../components/Footer';
import Breadcrumbs from '../components/Breadcrumbs';
import GuestCartBridge from '../components/GuestCartBridge';

/**
 * P1-20 : le bundle public était monolithique (586 kB, toutes les pages
 * importées statiquement). Seuls l'accueil, la boutique et la fiche produit
 * — le parcours d'achat — restent chargés d'emblée. Tout le reste est
 * découpé et chargé au moment où le visiteur y va : la carte (Leaflet),
 * le journal, le compte, les pages légales et le tunnel.
 */
// Parcours d'achat : chargé tout de suite.
import Home from '../pages/utilisateur/Home';
import Products from '../pages/utilisateur/Products';
import ProductDetail from '../pages/utilisateur/ProductDetail';

// Tout le reste : chargé à la demande.
const Panier = lazy(() => import('../pages/utilisateur/Panier'));
const Paiement = lazy(() => import('../pages/utilisateur/Paiement'));
const OrderSuccess = lazy(() => import('../pages/utilisateur/OrderSuccess'));
const MesCommandes = lazy(() => import('../pages/utilisateur/MesCommandes'));
const CommandeDetail = lazy(() => import('../pages/utilisateur/CommandeDetail'));
const About = lazy(() => import('../pages/utilisateur/About'));
const Contact = lazy(() => import('../pages/utilisateur/Contact'));
const Carte = lazy(() => import('../pages/utilisateur/Carte'));
const Producteurs = lazy(() => import('../pages/utilisateur/Producteurs'));
const PortraitProducteur = lazy(() => import('../pages/utilisateur/PortraitProducteur'));
const Ateliers = lazy(() => import('../pages/utilisateur/Ateliers'));
const AtelierDetail = lazy(() => import('../pages/utilisateur/AtelierDetail'));
const AtelierProducteurs = lazy(() => import('../pages/utilisateur/AtelierProducteurs'));
const Blog = lazy(() => import('../pages/utilisateur/Blog'));
const BlogDetail = lazy(() => import('../pages/utilisateur/BlogDetail'));
const Account = lazy(() => import('../pages/utilisateur/Account'));
// Pages légales et d'information : le pied de page les lie déjà depuis toutes
// les pages. Elles étaient auparavant non montées (liens morts → 404) ; elles
// sont désormais actives. Les informations d'entreprise non renseignées ne
// s'affichent plus sous forme de « [À COMPLÉTER] » (voir config/company.ts).
const FAQ = lazy(() => import('../pages/utilisateur/FAQ'));
const DeliveryReturns = lazy(() => import('../pages/utilisateur/DeliveryReturns'));
const Legal = lazy(() => import('../pages/utilisateur/Legal'));
const Privacy = lazy(() => import('../pages/utilisateur/Privacy'));
const Terms = lazy(() => import('../pages/utilisateur/Terms'));
const PrivacyPreferences = lazy(() => import('../pages/utilisateur/PrivacyPreferences'));
const SiteMapPage = lazy(() => import('../pages/utilisateur/SiteMapPage'));
const NewsletterUnsubscribe = lazy(() => import('../pages/utilisateur/NewsletterUnsubscribe'));
const NotFound = lazy(() => import('../pages/utilisateur/NotFound'));
import RouteMetadata from '../components/RouteMetadata';
const Login = lazy(() => import('../pages/authentification/Login'));
const Register = lazy(() => import('../pages/authentification/Register'));
const ForgotPassword = lazy(() => import('../pages/authentification/ForgotPassword'));
const ResetPassword = lazy(() => import('../pages/authentification/ResetPassword'));
const AdminProducts = lazy(() => import('../pages/admin/AdminProducts'));
const AdminOrders = lazy(() => import('../pages/admin/AdminOrders'));
const AdminCustomers = lazy(() => import('../pages/admin/AdminCustomers'));
const UnifiedDashboard = lazy(() => import('../pages/admin/UnifiedDashboard'));
const AdminSettings = lazy(() => import('../pages/admin/AdminSettings'));
const AdminBlog = lazy(() => import('../pages/admin/AdminBlog'));
const AdminAnalytics = lazy(() => import('../pages/admin/AdminAnalytics'));
const AdminCoupons = lazy(() => import('../pages/admin/AdminCoupons'));
const AdminCRM = lazy(() => import('../pages/admin/AdminCRM'));
// C-07 : pages inventaire et retours (existaient mais jamais routées)
const AdminInventory = lazy(() => import('../pages/admin/AdminInventory'));
const AdminReturns = lazy(() => import('../pages/admin/AdminReturns'));
const AdminReviews = lazy(() => import('../pages/admin/AdminReviews'));
const AdminProducers = lazy(() => import('../pages/admin/AdminProducers'));
const AdminWorkshops = lazy(() => import('../pages/admin/AdminWorkshops'));

const AppRoutes = () => {
  usePageTracker(); // Active le suivi global ici, à l'intérieur du Router
  return (
    <>
      <RouteMetadata />
      <Routes>
        {/* Public routes hors layout principal */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        {/* Admin routes */}
        <Route path="/admin" element={
          <ProtectedRoute requireAdmin>
            <Suspense fallback={<div role="status" className="p-8 text-center">Chargement de l’administration…</div>}>
              <AdminLayout />
            </Suspense>
          </ProtectedRoute>
        }>
          <Route index element={<UnifiedDashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="blog" element={<AdminBlog />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="coupons" element={<AdminCoupons />} />
          <Route path="crm" element={<AdminCRM />} />
          <Route path="inventory" element={<AdminInventory />} />
          <Route path="returns" element={<AdminReturns />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="producers" element={<AdminProducers />} />
          <Route path="workshops" element={<AdminWorkshops />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
        
        {/* Main site routes (Utilisateur) */}
        <Route path="/*" element={
          <div className="min-h-screen bg-white flex flex-col">
            {/* P1-19 : un utilisateur clavier retraversait l'en-tête entier
                (recherche, menus, compte) à chaque page. */}
            <a
              href="#contenu"
              className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-2 focus:left-2 focus:bg-white focus:text-[#4B2E05] focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg focus:underline"
            >
              Aller au contenu
            </a>
            {/* P0-3 : fusionne le panier du visiteur dans son compte après connexion. */}
            <GuestCartBridge />
            <Header />
            <Breadcrumbs />
            <main id="contenu" tabIndex={-1} className="flex-1">
              {/* P1-20 : un seul point de repli pour les pages chargées à la
                  demande. P1-19 : `main` porte un id pour le lien d'évitement. */}
              <Suspense
                fallback={
                  <div role="status" className="p-10 text-center text-[#4B2E05]">
                    Chargement de la page…
                  </div>
                }
              >
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/products" element={<Products />} />
                <Route path="/product/:id" element={<ProductDetail />} />
                <Route path="/panier" element={<Panier />} />
                <Route path="/carte" element={<Carte />} />
                <Route path="/producteurs" element={<Producteurs />} />
                <Route path="/producteurs/:slug" element={<PortraitProducteur />} />
                <Route path="/ateliers" element={<Ateliers />} />
                <Route path="/ateliers/:slug" element={<AtelierDetail />} />
                <Route path="/atelier-producteurs" element={<AtelierProducteurs />} />
                {/* P0-3 : tunnel ouvert aux visiteurs. Le compte est créé à
                    l'étape 1 (décision du 11/12/2026) ; un visiteur sans panier
                    local voit un état vide utile, pas un formulaire trompeur. */}
                <Route path="/paiement" element={<Paiement />} />
                <Route path="/order-success" element={<OrderSuccess />} />
                <Route path="/mes-commandes" element={
                  <ProtectedRoute>
                    <MesCommandes />
                  </ProtectedRoute>
                } />
                <Route path="/commande/:id" element={
                  <ProtectedRoute>
                    <CommandeDetail />
                  </ProtectedRoute>
                } />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:id" element={<BlogDetail />} />
                <Route path="/account" element={
                  <ProtectedRoute>
                    <Account />
                  </ProtectedRoute>
                } />
                <Route path="/privacy/preferences" element={<PrivacyPreferences />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/faq" element={<FAQ />} />
                <Route path="/livraison-retours" element={<DeliveryReturns />} />
                <Route path="/mentions-legales" element={<Legal />} />
                <Route path="/conditions-generales-de-vente" element={<Terms />} />
                <Route path="/plan-du-site" element={<SiteMapPage />} />
                <Route path="/newsletter/desinscription" element={<NewsletterUnsubscribe />} />
                <Route path="/order-confirmation" element={
                  <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                    <div className="text-center">
                      <h1 className="text-3xl font-bold text-green-700 mb-4">Commande Confirmée !</h1>
                      <p className="text-lg text-gray-600">Merci pour votre commande.</p>
                    </div>
                  </div>
                } />
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
            </main>
            <Footer />
          </div>
        } />
      </Routes>
    </>
  );
};

export default AppRoutes;
