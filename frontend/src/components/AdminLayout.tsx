import React, { useState } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, ShoppingCart, Users, Settings, 
  LogOut, Menu, X, Home, Bell, Search, User, ChevronRight,
  HelpCircle, BookOpen, LineChart, Mail, Sprout, CalendarDays,
  Boxes, Undo2, Ticket, MessageSquare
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
    { name: 'Avis clients', href: '/admin/reviews', icon: MessageSquare },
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
        mobile ? 'bg-white text-ink-700' : 'bg-ink-950 text-ink-300'
      }`}
    >
      {/* Brand Section */}
      <div
        className={`flex items-center justify-between border-b px-6 py-6 sm:px-8 ${
          mobile ? 'border-ink-100' : 'border-gray-800/50'
        }`}
      >
        <Link to="/admin" className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-[10px] text-xl font-semibold ${
              mobile ? 'bg-gray-900 text-white' : 'bg-white text-ink-950'
            }`}
          >
            R
          </div>
          <span className={`text-xl font-semibold tracking-tight ${mobile ? 'text-ink-950' : 'text-white'}`}>
            ROOT<span className="text-xs italic tracking-[0.2em] text-ink-400">ADMIN</span>
          </span>
        </Link>
        <button
          type="button"
          aria-label="Fermer le menu"
          className={`rounded-[10px] p-2 transition-colors lg:hidden ${
            mobile ? 'text-ink-500 hover:bg-ink-100 hover:text-ink-950' : 'text-ink-400 hover:text-white'
          }`}
          onClick={() => setSidebarOpen(false)}
        >
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        <p className="mb-3 px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-500">Navigation</p>
        
        {navigation.map((item) => {
          const isActive = location.pathname === item.href;
          return (
            <Link
              key={item.name}
              to={item.href}
              onClick={() => setSidebarOpen(false)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex items-center rounded-[10px] px-4 py-2.5 text-[13px] font-medium transition-colors duration-150 ${
                isActive
                  ? mobile
                    ? 'bg-ink-100 text-ink-950'
                    : 'bg-white text-ink-950 shadow-sm'
                  : mobile
                    ? 'text-ink-500 hover:bg-ink-50 hover:text-ink-950'
                    : 'text-ink-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <item.icon className={`mr-4 h-[18px] w-[18px] ${isActive ? 'text-ink-950' : 'text-ink-500 group-hover:text-ink-300'}`} />
              {item.name}
              {isActive && <ChevronRight className="ml-auto w-4 h-4 opacity-50" />}
            </Link>
          );
        })}

        <div className="pt-8">
          <p className="mb-3 px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-500">Administration</p>
          <Link
            to="/"
            className="group flex items-center px-4 py-3 text-sm font-semibold rounded-[10px] text-ink-400 hover:bg-white/5 hover:text-white transition-all mt-2"
          >
            <Home className={`mr-4 h-5 w-5 opacity-50`} />
            Retour au site
          </Link>
        </div>
      </nav>

      {/* Pied du menu : identité et déconnexion */}
      <div className={mobile ? 'border-t border-ink-100 p-4' : 'border-t border-gray-800/50 p-4'}>
        <div className={mobile ? 'rounded-[14px] border border-ink-100 bg-ink-50 p-4' : 'rounded-[14px] border border-gray-700/30 bg-gray-800/30 p-4'}>
          <div className="mb-4 flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-[10px] text-xs font-semibold ${
                mobile ? 'bg-gray-900 text-white' : 'bg-white text-ink-950'
              }`}
            >
              {authState.user?.firstName?.charAt(0)}
              {authState.user?.lastName?.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className={`truncate text-sm font-bold ${mobile ? 'text-ink-950' : 'text-white'}`}>
                {authState.user?.firstName}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-400">Administrateur</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center justify-center gap-2 rounded-[10px] py-2.5 text-xs font-bold transition-all ${
              mobile
                ? 'border border-ink-200 bg-white text-ink-800 hover:bg-rose-50 hover:text-rose-700'
                : 'bg-white/5 text-ink-300 hover:bg-rose-500 hover:text-white'
            }`}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" /> DÉCONNEXION
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-paper">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* top header bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ink-100 bg-white/95 px-4 backdrop-blur lg:h-[72px] lg:px-8">
          <div className="flex items-center gap-4 flex-1">
            <button type="button" 
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-900 lg:hidden"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="relative max-w-md w-full hidden sm:block">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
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
                className="w-full rounded-[10px] border border-ink-100 bg-ink-50/70 py-2 pl-10 pr-4 text-[13px] text-ink-900 outline-none transition-all placeholder:text-ink-300 focus:border-ink-900 focus:bg-white focus:ring-[3px] focus:ring-ink-900/[0.07]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              aria-label="Notifications"
              className="relative p-2.5 text-ink-400 hover:text-ink-950 hover:bg-ink-50 rounded-[10px] transition-all"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-gray-900 border-2 border-white rounded-full" />
            </button>
            <button
              type="button"
              aria-label="Aide"
              className="hidden sm:flex p-2.5 text-ink-400 hover:text-ink-700 hover:bg-ink-50 rounded-[10px] transition-all"
            >
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="h-10 w-[1px] bg-ink-100 mx-1 hidden sm:block"></div>
            <div className="flex items-center gap-3 pl-1">
                <div className="hidden md:block text-right">
                    <p className="text-sm font-bold text-ink-950 leading-none">{authState.user?.firstName} {authState.user?.lastName}</p>
                    <p className="text-[10px] text-ink-400 font-bold uppercase mt-1">Gérant</p>
                </div>
                <div className="w-10 h-10 rounded-[10px] bg-gray-900 flex items-center justify-center text-white text-xs font-bold ring-4 ring-gray-100">
                    <User className="w-5 h-5" />
                </div>
            </div>
          </div>
        </header>

        {/* content area */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-7xl mx-auto"
          >
            {/* simple breadcrumb indicator */}
            <nav
              aria-label="Fil d’Ariane"
              className="mb-5 flex w-fit items-center gap-1 rounded-full border border-ink-100 bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400 sm:mb-7"
            >
              Administration <span className="mx-2 text-ink-300">/</span>
              <span className="text-ink-950">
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
  <div className="p-4 font-admin lg:p-8">
    <div className="mx-auto max-w-7xl">{children}</div>
  </div>
);

export default AdminLayout;
