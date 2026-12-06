import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import AdminLayout from '../../components/admin/AdminLayout';

interface Analytics {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  conversionRate: number;
  topProducts: any[];
  revenueByDay: any[];
}

const Container = styled.div`
  padding: 24px;
  background-color: #f5f5f5;
  min-height: 100vh;
`;

const Title = styled.h1`
  font-size: 28px;
  font-weight: 600;
  color: #333;
  margin-bottom: 24px;
`;

const MetricsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin-bottom: 24px;
`;

const MetricCard = styled.div`
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
`;

const MetricLabel = styled.div`
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
`;

const MetricValue = styled.div`
  font-size: 32px;
  font-weight: 600;
  color: #333;
`;

const MetricTrend = styled.div`
  font-size: 12px;
  color: #27ae60;
  margin-top: 8px;
`;

const ChartsGrid = styled.div`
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
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  padding: 20px;
`;

const CardTitle = styled.h2`
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 20px;
  color: #333;
`;

const ChartPlaceholder = styled.div`
  height: 300px;
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
  font-size: 14px;
`;

const ListItem = styled.div`
  display: flex;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid #e0e0e0;

  &:last-child {
    border-bottom: none;
  }
`;

const ProductName = styled.div`
  font-weight: 500;
  color: #333;
`;

const ProductRevenue = styled.div`
  font-weight: 600;
  color: #27ae60;
`;

const AdminAnalytics: React.FC = () => {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/orders/admin/analytics', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to fetch analytics');
      const data = await response.json();
      setAnalytics(data);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <Container>
          <Title>Loading analytics...</Title>
        </Container>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <Container>
        <Title>Analytics & Reports</Title>

        <MetricsGrid>
          <MetricCard>
            <MetricLabel>Total Revenue</MetricLabel>
            <MetricValue>${(analytics?.totalRevenue || 0).toLocaleString()}</MetricValue>
            <MetricTrend>↑ 12.5% vs last month</MetricTrend>
          </MetricCard>

          <MetricCard>
            <MetricLabel>Total Orders</MetricLabel>
            <MetricValue>{analytics?.totalOrders || 0}</MetricValue>
            <MetricTrend>↑ 8.2% vs last month</MetricTrend>
          </MetricCard>

          <MetricCard>
            <MetricLabel>Average Order Value</MetricLabel>
            <MetricValue>${(analytics?.averageOrderValue || 0).toFixed(2)}</MetricValue>
            <MetricTrend>↑ 3.1% vs last month</MetricTrend>
          </MetricCard>

          <MetricCard>
            <MetricLabel>Conversion Rate</MetricLabel>
            <MetricValue>{(analytics?.conversionRate || 0).toFixed(2)}%</MetricValue>
            <MetricTrend>↑ 1.2% vs last month</MetricTrend>
          </MetricCard>
        </MetricsGrid>

        <ChartsGrid>
          <Card>
            <CardTitle>Revenue Over Time</CardTitle>
            <ChartPlaceholder>
              📊 Line chart showing revenue trends (Chart library integration needed)
            </ChartPlaceholder>
          </Card>

          <Card>
            <CardTitle>Top Products</CardTitle>
            <div>
              {analytics?.topProducts && analytics.topProducts.length > 0 ? (
                analytics.topProducts.map((product, i) => (
                  <ListItem key={i}>
                    <ProductName>{product.name}</ProductName>
                    <ProductRevenue>${product.revenue.toFixed(2)}</ProductRevenue>
                  </ListItem>
                ))
              ) : (
                <div style={{ textAlign: 'center', color: '#999', padding: '20px' }}>
                  No data available
                </div>
              )}
            </div>
          </Card>
        </ChartsGrid>

        <Card style={{ marginTop: '24px' }}>
          <CardTitle>Order Distribution</CardTitle>
          <ChartPlaceholder>
            📈 Bar chart showing order distribution by status (Chart library integration needed)
          </ChartPlaceholder>
        </Card>
      </Container>
    </AdminLayout>
  );
};

export default AdminAnalytics;
