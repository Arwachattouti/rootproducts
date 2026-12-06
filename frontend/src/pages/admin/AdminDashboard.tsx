import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import AdminLayout from '../../components/admin/AdminLayout';
import StatCards from '../../components/admin/StatCards';
import RecentOrders from '../../components/admin/RecentOrders';
import InventoryAlerts from '../../components/admin/InventoryAlerts';

interface DashboardStats {
  totalOrders: number;
  totalRevenue: number;
  totalProducts: number;
  lowStockProducts: number;
  pendingReturns: number;
  recentOrders: any[];
  inventoryAlerts: any[];
}

const DashboardContainer = styled.div`
  padding: 24px;
  background-color: #f5f5f5;
  min-height: 100vh;
`;

const DashboardTitle = styled.h1`
  font-size: 28px;
  font-weight: 600;
  margin-bottom: 24px;
  color: #333;
`;

const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin-bottom: 32px;
`;

const ContentGrid = styled.div`
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 24px;

  @media (max-width: 1200px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.div`
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  padding: 20px;
`;

const CardTitle = styled.h2`
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 16px;
  color: #333;
`;

const LoadingSpinner = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
  font-size: 16px;
  color: #666;

  &::after {
    content: '';
    width: 40px;
    height: 40px;
    border: 4px solid #f3f3f3;
    border-top: 4px solid #667eea;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
`;

const ErrorMessage = styled.div`
  background-color: #fee;
  border: 1px solid #f99;
  color: #c33;
  padding: 12px 16px;
  border-radius: 4px;
  margin-bottom: 16px;
`;

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check if user is admin
    const userRole = localStorage.getItem('userRole');
    if (userRole !== 'admin') {
      navigate('/login');
      return;
    }

    fetchDashboardStats();
  }, [navigate]);

  const fetchDashboardStats = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch dashboard statistics
      const response = await fetch('/api/orders/admin/dashboard/stats', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch dashboard stats');
      }

      const data = await response.json();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      console.error('Failed to fetch dashboard stats:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout>
      <DashboardContainer>
        <DashboardTitle>Admin Dashboard</DashboardTitle>

        {error && <ErrorMessage>{error}</ErrorMessage>}

        {loading ? (
          <LoadingSpinner />
        ) : stats ? (
          <>
            <StatsGrid>
              <StatCards
                title="Total Orders"
                value={stats.totalOrders}
                icon="📦"
                trend="+12.5%"
              />
              <StatCards
                title="Total Revenue"
                value={`$${stats.totalRevenue.toLocaleString()}`}
                icon="💰"
                trend="+8.2%"
              />
              <StatCards
                title="Total Products"
                value={stats.totalProducts}
                icon="🛍️"
                trend={`${stats.lowStockProducts} low`}
              />
              <StatCards
                title="Pending Returns"
                value={stats.pendingReturns}
                icon="↩️"
                trend="Requires action"
              />
            </StatsGrid>

            <ContentGrid>
              <Card>
                <CardTitle>Recent Orders</CardTitle>
                <RecentOrders orders={stats.recentOrders} />
              </Card>

              <Card>
                <CardTitle>Inventory Alerts</CardTitle>
                <InventoryAlerts alerts={stats.inventoryAlerts} />
              </Card>
            </ContentGrid>
          </>
        ) : null}
      </DashboardContainer>
    </AdminLayout>
  );
};

export default AdminDashboard;
