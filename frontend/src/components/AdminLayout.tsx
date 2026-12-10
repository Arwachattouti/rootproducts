import React, { useState } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, ShoppingCart, Users, Settings, 
  LogOut, Menu, X, Home, Bell, Search, User, ChevronRight,
  HelpCircle, BookOpen, LineChart, Mail, Sprout, CalendarDays,
  Boxes, Undo2, Ticket
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { useSelector } from 'react-redux';
import { selectUser } from '../state/slices/userSlice';
import { useLogoutMutation } from '../state/apiService';

const AdminLayout: React.FC = () => {
  const authState = useSelector(selectUser);
  const [triggerLogout] = useLogoutMutation();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const navigation = [
    { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { name: 'Produits', href: '/admin/products', icon: Package },
    { name: 'Commandes', href: '/admin/orders', icon: ShoppingCart },
    { name: 'Inventaire', href: '/admin/inventory', icon: Boxes },
    { name: 'Retours', href: '/admin/returns', icon: Undo2 },
    { name: 'Clients', href: '/admin/customers', icon: Users },
    { name: 'Producteurs', href: '/admin/producers', icon: Sprout },
    { name: 'Ateliers & réservations', href: '/admin/workshops', icon: CalendarDays },
    { name: 'Blog & Recettes', href: '/admin/blog', icon: BookOpen },
    { name: 'Codes Promo', href: '/admin/coupons', icon: Ticket },
    { name: 'Analytiques', href: '/admin/analytics', icon: LineChart },
    { name: 'CRM / Messages', href: '/admin/crm', icon: Mail },
    { name: 'Configuration', href: '/admin/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    try {
      await triggerLogout().unwrap();
      navigate('/login');
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <div
      className={`flex h-full w-full flex-col ${
        mobile ? 'bg-white text-gray-700' : 'bg-gray-950 text-gray-300'
      }`}
    >
      {/* Brand Section */}
      <div
        className={`flex items-center justify-between border-b px-6 py-6 sm:px-8 ${
          mobile ? 'border-gray-100' : 'border-gray-800/50'
        }`}
      >
        <Link to="/admin" className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl font-black ${
              mobile ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'
            }`}
          >
            R
          </div>
          <span className={`text-xl font-black tracking-tight ${mobile ? 'text-gray-900' : 'text-white'}`}>
            ROOT<span className="text-xs italic tracking-[0.2em] text-gray-400">ADMIN</span>
          </span>
        </Link>
        <button
          type="button"
          aria-label="Fermer le menu"
          className={`rounded-xl p-2 transition-colors lg:hidden ${
            mobile ? 'text-gray-500 hover:bg-gray-100 hover:text-gray-900' : 'text-gray-400 hover:text-white'
          }`}
          onClick={() => setSidebarOpen(false)}
        >
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        <p className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4">Navigation</p>
        
        {navigation.map((item) => {
          const isActive = location.pathname === item.href;
          return (
            <Link
              key={item.name}
              to={item.href}
              onClick={() => setSidebarOpen(false)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex items-center rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                isActive
                  ? mobile
                    ? 'bg-gray-100 text-gray-900'
                    : 'bg-white text-gray-900 shadow-sm'
                  : mobile
                    ? 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                    : 'text-gray-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <item.icon className={`mr-4 h-5 w-5 ${isActive ? 'text-gray-900' : 'text-gray-500 group-hover:text-gray-300'}`} />
              {item.name}
              {isActive && <ChevronRight className="ml-auto w-4 h-4 opacity-50" />}
            </Link>
          );
        })}

        <div className="pt-8">
          <p className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4">Administration</p>
          <Link
            to="/"
            className="group flex items-center px-4 py-3 text-sm font-semibold rounded-xl text-gray-400 hover:bg-white/5 hover:text-white transition-all mt-2"
          >
            <Home className={`mr-4 h-5 w-5 opacity-50`} />
            Retour au site
          </Link>
        </div>
      </nav>

      {/* Pied du menu : identité et déconnexion */}
      <div className={mobile ? 'border-t border-gray-100 p-4' : 'border-t border-gray-800/50 p-4'}>
        <div className={mobile ? 'rounded-2xl border border-gray-100 bg-gray-50 p-4' : 'rounded-2xl border border-gray-700/30 bg-gray-800/30 p-4'}>
          <div className="mb-4 flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-xs font-black ${
                mobile ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'
              }`}
            >
              {authState.user?.firstName?.charAt(0)}
              {authState.user?.lastName?.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className={`truncate text-sm font-bold ${mobile ? 'text-gray-900' : 'text-white'}`}>
                {authState.user?.firstName}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Administrateur</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all ${
              mobile
                ? 'border border-gray-200 bg-white text-gray-700 hover:bg-rose-50 hover:text-rose-700'
                : 'bg-white/5 text-gray-300 hover:bg-rose-500 hover:text-white'
            }`}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" /> DÉCONNEXION
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* top header bar */}
        <header className="h-20 bg-white border-b border-gray-100 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30 shadow-sm shadow-black/5">
          <div className="flex items-center gap-4 flex-1">
            <button 
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2.5 rounded-xl bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="relative max-w-md w-full hidden sm:block">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="search"
                placeholder="Rechercher une commande, un client…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || !searchQuery.trim()) return;
                  // L'en-tête est commun à tous les écrans : on ouvre la liste
                  // concernée avec le terme déjà saisi.
                  const target = ['/admin/orders', '/admin/customers', '/admin/products'].find((path) =>
                    location.pathname.startsWith(path),
                  );
                  const base = target ?? '/admin/orders';
                  navigate(`${base}?q=${encodeURIComponent(searchQuery.trim())}`);
                }}
                aria-label="Recherche globale"
                className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-transparent rounded-xl text-sm transition-all focus:border-gray-300 focus:bg-white focus:ring-4 focus:ring-gray-900/5 outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              aria-label="Notifications"
              className="relative p-2.5 text-gray-400 hover:text-gray-900 hover:bg-gray-50 rounded-xl transition-all"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-gray-900 border-2 border-white rounded-full" />
            </button>
            <button
              type="button"
              aria-label="Aide"
              className="hidden sm:flex p-2.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-xl transition-all"
            >
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="h-10 w-[1px] bg-gray-100 mx-1 hidden sm:block"></div>
            <div className="flex items-center gap-3 pl-1">
                <div className="hidden md:block text-right">
                    <p className="text-sm font-bold text-gray-900 leading-none">{authState.user?.firstName} {authState.user?.lastName}</p>
                    <p className="text-[10px] text-gray-400 font-bold uppercase mt-1">Gérant</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-gray-900 flex items-center justify-center text-white text-xs font-bold ring-4 ring-gray-100">
                    <User className="w-5 h-5" />
                </div>
            </div>
          </div>
        </header>

        {/* content area */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-10">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-7xl mx-auto"
          >
            {/* simple breadcrumb indicator */}
            <nav
              aria-label="Fil d’Ariane"
              className="mb-6 flex w-fit items-center rounded-full border border-gray-100 bg-white/50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400 sm:mb-8"
            >
              Administration <span className="mx-2 text-gray-300">/</span>
              <span className="text-gray-900">
                {navigation.find((item) => item.href === location.pathname)?.name ||
                  (location.pathname === '/admin' ? 'Tableau de bord' : 'Page')}
              </span>
            </nav>
            
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" 
              onClick={() => setSidebarOpen(false)} 
            />
            
            <motion.div 
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute left-0 top-0 bottom-0 w-72 bg-white shadow-2xl"
            >
              <SidebarContent mobile />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

/**
 * Enveloppe de page du back-office.
 *
 * La route `/admin` monte `AdminLayout` (barre latérale + en-tête + `<Outlet />`).
 * Une page enfant ne doit donc PAS rendre `AdminLayout` : elle rend `AdminShell`,
 * sinon la barre latérale et l'en-tête apparaissent deux fois (bug constaté sur
 * toutes les pages du menu). `AdminShell` n'est qu'un conteneur de contenu.
 */
export const AdminShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="p-4 lg:p-8">
    <div className="max-w-7xl mx-auto">{children}</div>
  </div>
);

export default AdminLayout;
