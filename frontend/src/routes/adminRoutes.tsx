import { lazy } from 'react';

// Admin components - lazy loaded
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'));
const AdminOrders = lazy(() => import('../pages/admin/AdminOrders'));
const AdminProducts = lazy(() => import('../pages/admin/AdminProducts'));
const AdminInventory = lazy(() => import('../pages/admin/AdminInventory'));
const AdminReturns = lazy(() => import('../pages/admin/AdminReturns'));
const AdminAnalytics = lazy(() => import('../pages/admin/AdminAnalytics'));

export const adminRoutes = [
  {
    path: '/admin',
    element: AdminDashboard,
    protected: true,
    requiredRole: 'admin',
    label: 'Dashboard'
  },
  {
    path: '/admin/orders',
    element: AdminOrders,
    protected: true,
    requiredRole: 'admin',
    label: 'Orders'
  },
  {
    path: '/admin/products',
    element: AdminProducts,
    protected: true,
    requiredRole: 'admin',
    label: 'Products'
  },
  {
    path: '/admin/inventory',
    element: AdminInventory,
    protected: true,
    requiredRole: 'admin',
    label: 'Inventory'
  },
  {
    path: '/admin/returns',
    element: AdminReturns,
    protected: true,
    requiredRole: 'admin',
    label: 'Returns'
  },
  {
    path: '/admin/analytics',
    element: AdminAnalytics,
    protected: true,
    requiredRole: 'admin',
    label: 'Analytics'
  }
];

export default adminRoutes;
