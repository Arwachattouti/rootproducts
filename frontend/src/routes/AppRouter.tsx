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

import Blog from '../pages/utilisateur/Blog';
import BlogDetail from '../pages/utilisateur/BlogDetail'; 
import Account from '../pages/utilisateur/Account';
import Legal from '../pages/utilisateur/Legal';
import Privacy from '../pages/utilisateur/Privacy';
import Terms from '../pages/utilisateur/Terms';
import Login from '../pages/authentification/Login';
import Register from '../pages/authentification/Register';
import AdminProducts from '../pages/admin/AdminProducts';
import AdminOrders from '../pages/admin/AdminOrders';
import AdminCustomers from '../pages/admin/AdminCustomers';
import UnifiedDashboard from '../pages/admin/UnifiedDashboard';
import AdminSettings from '../pages/admin/AdminSettings';
import AdminBlog from '../pages/admin/AdminBlog';
import AdminAnalytics from '../pages/admin/AdminAnalytics';
import AdminCoupons from '../pages/admin/AdminCoupons';
import AdminCRM from '../pages/admin/AdminCRM';

const AppRoutes = () => {
  usePageTracker(); // Active le suivi global ici, à l'intérieur du Router
  return (
    <>
      <Routes>
        {/* Public routes hors layout principal */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        {/* Admin routes */}
        <Route path="/admin" element={
          <ProtectedRoute requireAdmin>
            <AdminLayout />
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
                <Route path="/legal" element={<Legal />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/order-confirmation" element={
                  <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                    <div className="text-center">
                      <h1 className="text-3xl font-bold text-green-700 mb-4">Commande Confirmée !</h1>
                      <p className="text-lg text-gray-600">Merci pour votre commande.</p>
                    </div>
                  </div>
                } />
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
