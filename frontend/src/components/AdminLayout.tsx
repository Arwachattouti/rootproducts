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

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#111827] text-gray-300 w-full">
      {/* Brand Section */}
      <div className="px-8 py-8 flex items-center justify-between border-b border-gray-800/50">
        <Link to="/admin" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center font-black text-white text-xl shadow-lg shadow-green-500/20">
            R
          </div>
          <span className="text-xl font-black text-white tracking-tight">ROOT<span className="text-green-500 text-xs italic">ADMIN</span></span>
        </Link>
        <button className="lg:hidden p-2 text-gray-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
          <X className="w-6 h-6" />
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
              className={`group flex items-center px-4 py-3 text-sm font-semibold rounded-xl transition-all duration-200 ${isActive
                ? 'bg-green-600/10 text-green-400 border-l-4 border-green-500'
                : 'hover:bg-gray-800/50 hover:text-white'
                }`}
            >
              <item.icon className={`mr-4 h-5 w-5 ${isActive ? 'text-green-400' : 'text-gray-500 group-hover:text-gray-300'}`} />
              {item.name}
              {isActive && <ChevronRight className="ml-auto w-4 h-4 opacity-50" />}
            </Link>
          );
        })}

        <div className="pt-8">
          <p className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4">Administration</p>
          <Link
            to="/"
            className="group flex items-center px-4 py-3 text-sm font-semibold rounded-xl text-gray-400 hover:bg-gray-800/50 hover:text-white transition-all mt-2"
          >
            <Home className="mr-4 h-5 w-5 opacity-50" />
            Retour au site
          </Link>
        </div>
      </nav>

      {/* Footer Profile */}
      <div className="p-4 border-t border-gray-800/50">
        <div className="bg-gray-800/30 rounded-2xl p-4 border border-gray-700/30">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-green-500 to-emerald-600 flex items-center justify-center text-white text-xs font-bold shadow-lg shadow-green-500/10">
              {authState.user?.firstName?.charAt(0)}{authState.user?.lastName?.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">{authState.user?.firstName}</p>
              <p className="text-[10px] text-green-500 font-bold uppercase tracking-widest">Premium Admin</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center py-2.5 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-xl text-xs font-bold transition-all gap-2"
          >
            <LogOut className="w-4 h-4" /> DÉCONNEXION
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F9FAFB]">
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
                type="text" 
                placeholder="Rechercher une commande, un client..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 bg-gray-100/50 border-transparent focus:bg-white focus:border-green-500 focus:ring-4 focus:ring-green-500/10 rounded-xl text-sm transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button className="p-2.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-xl transition-all relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 border-2 border-white rounded-full"></span>
            </button>
            <button className="hidden sm:flex p-2.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-xl transition-all">
              <HelpCircle className="w-5 h-5" />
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
            <div className="flex items-center text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] mb-8 bg-white/50 w-fit px-3 py-1.5 rounded-full border border-gray-100">
               Pages <span className="mx-2 text-gray-300">/</span> 
               <span className="text-gray-900">{location.pathname.split('/').pop() || 'Dashboard'}</span>
            </div>
            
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
              <SidebarContent />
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
