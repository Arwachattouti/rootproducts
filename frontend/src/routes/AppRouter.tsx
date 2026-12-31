import { lazy, Suspense, type ReactNode } from 'react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute'; // Vérifiez le chemin
import AdminLayout from '../components/AdminLayout'; // Vérifiez le chemin
import { usePageTracker } from '../hooks/usePageTracker';

// Components
import Header from '../components/Header';
import Footer from '../components/Footer';
import Breadcrumbs from '../components/Breadcrumbs';

// Pages
import Home from '../pages/utilisateur/Home';
import Products from '../pages/utilisateur/Products';
import ProductDetail from '../pages/utilisateur/ProductDetail';
import Panier from '../pages/utilisateur/Panier';
import Paiement from '../pages/utilisateur/Paiement';

import OrderSuccess from '../pages/utilisateur/OrderSuccess';
import MesCommandes from '../pages/utilisateur/MesCommandes';
import CommandeDetail from '../pages/utilisateur/CommandeDetail';
import About from '../pages/utilisateur/About';
import Contact from '../pages/utilisateur/Contact';


import Carte from '../pages/utilisateur/Carte';
import Producteurs from '../pages/utilisateur/Producteurs';
import PortraitProducteur from '../pages/utilisateur/PortraitProducteur';
import Ateliers from '../pages/utilisateur/Ateliers';
import AtelierDetail from '../pages/utilisateur/AtelierDetail';
import AtelierProducteurs from '../pages/utilisateur/AtelierProducteurs';

import Blog from '../pages/utilisateur/Blog';
import BlogDetail from '../pages/utilisateur/BlogDetail'; 
import Account from '../pages/utilisateur/Account';
// Les pages publiques légales restent fermées tant que les informations et les
// politiques réelles ne sont pas validées. Les maquettes ci-dessous ne sont
// routées que dans l'aperçu isolé, sous /apercu/.
import PrivacyPreferences from '../pages/utilisateur/PrivacyPreferences';
import SiteMapPage from '../pages/utilisateur/SiteMapPage';
import NotFound from '../pages/utilisateur/NotFound';
import RouteMetadata from '../components/RouteMetadata';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';
import { legalExampleLinks } from '../features/partnerPreview/legalExampleRoutes';
import Login from '../pages/authentification/Login';
import Register from '../pages/authentification/Register';
import ForgotPassword from '../pages/authentification/ForgotPassword';
import ResetPassword from '../pages/authentification/ResetPassword';
const LegalExamples = lazy(() => import('../features/partnerPreview/LegalExamples'));
const Partenaires = lazy(() => import('../pages/utilisateur/Partenaires'));
const PartnerApplication = lazy(() => import('../pages/utilisateur/PartnerApplication'));
const PartnerApplicationsPreview = lazy(() => import('../pages/admin/PartnerApplicationsPreview'));
const ProducerPortalPreview = lazy(() => import('../pages/utilisateur/ProducerPortalPreview'));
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
const AdminProducers = lazy(() => import('../pages/admin/AdminProducers'));
const AdminWorkshops = lazy(() => import('../pages/admin/AdminWorkshops'));

const PartnerPage = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<div role="status" className="p-8 text-center text-[#4B2E05]">Chargement de la page…</div>}>
    {children}
  </Suspense>
);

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
        {/* Parcours fictifs, jamais accessibles depuis la production. */}
        <Route path="/producteur" element={isIsolatedPreview() ? <PartnerPage><ProducerPortalPreview /></PartnerPage> : <NotFound />} />
        <Route path="/apercu/candidatures" element={isIsolatedPreview() ? <PartnerPage><PartnerApplicationsPreview /></PartnerPage> : <NotFound />} />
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
          <Route path="producers" element={<AdminProducers />} />
          <Route path="workshops" element={<AdminWorkshops />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
        
        {/* Main site routes (Utilisateur) */}
        <Route path="/*" element={
          <div className="min-h-screen bg-white flex flex-col">
            <Header />
            <Breadcrumbs />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/products" element={<Products />} />
                <Route path="/product/:id" element={<ProductDetail />} />
                <Route path="/panier" element={<Panier />} />
                <Route path="/carte" element={<Carte />} />
                <Route path="/producteurs" element={<Producteurs />} />
                <Route path="/producteurs/:slug" element={<PortraitProducteur />} />
                <Route path="/partenaires" element={<PartnerPage><Partenaires /></PartnerPage>} />
                <Route path="/partenaires/candidature" element={<PartnerPage><PartnerApplication /></PartnerPage>} />
                <Route path="/ateliers" element={<Ateliers />} />
                <Route path="/ateliers/:slug" element={<AtelierDetail />} />
                <Route path="/atelier-producteurs" element={<AtelierProducteurs />} />
                <Route path="/paiement" element={
                  <ProtectedRoute>
                    <Paiement />
                  </ProtectedRoute>
                } />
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
                {legalExampleLinks.map(({ path, kind }) => <Route
                  key={path}
                  path={path}
                  element={isIsolatedPreview() ? <PartnerPage><LegalExamples kind={kind} /></PartnerPage> : <NotFound />}
                />)}
                <Route path="/plan-du-site" element={<SiteMapPage />} />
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
            </main>
            <Footer />
          </div>
        } />
      </Routes>
    </>
  );
};

export default AppRoutes;
