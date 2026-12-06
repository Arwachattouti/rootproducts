import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import AdminLayout from '../../components/admin/AdminLayout';

interface Alert {
  _id: string;
  product: string;
  currentStock: number;
  alertThreshold: number;
  severity: 'low' | 'medium' | 'high';
  alertType: 'low_stock' | 'out_of_stock';
  acknowledged: boolean;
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

const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
`;

const StatCard = styled.div`
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
`;

const StatValue = styled.div`
  font-size: 28px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
`;

const StatLabel = styled.div`
  font-size: 14px;
  color: #666;
`;

const Card = styled.div`
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  padding: 20px;
`;

const AlertItem = styled.div<{ $severity: string }>`
  padding: 16px;
  border-radius: 4px;
  border-left: 4px solid;
  margin-bottom: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-left-color: ${props => {
    switch (props.$severity) {
      case 'high': return '#e74c3c';
      case 'medium': return '#f39c12';
      case 'low': return '#9b59b6';
      default: return '#999';
    }
  }};
  background-color: ${props => {
    switch (props.$severity) {
      case 'high': return '#ffebee';
      case 'medium': return '#fff3e0';
      case 'low': return '#f3e5f5';
      default: return '#f5f5f5';
    }
  }};
`;

const AlertContent = styled.div`
  flex: 1;
`;

const AlertTitle = styled.div`
  font-weight: 600;
  margin-bottom: 4px;
  color: #333;
`;

const AlertInfo = styled.div`
  font-size: 12px;
  color: #666;
`;

const AlertActions = styled.div`
  display: flex;
  gap: 8px;
`;

const Button = styled.button`
  padding: 6px 12px;
  background-color: #667eea;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;

  &:hover {
    background-color: #5568d3;
  }
`;

const AdminInventory: React.FC = () => {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalAlerts: 0,
    highSeverity: 0,
    outOfStock: 0,
  });

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/orders/admin/inventory/alerts', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to fetch alerts');
      const data = await response.json();
      setAlerts(data.alerts || []);
      setStats({
        totalAlerts: data.alerts?.length || 0,
        highSeverity: data.alerts?.filter((a: Alert) => a.severity === 'high').length || 0,
        outOfStock: data.alerts?.filter((a: Alert) => a.alertType === 'out_of_stock').length || 0,
      });
    } catch (error) {
      console.error('Failed to fetch alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAcknowledge = async (alertId: string) => {
    try {
      const response = await fetch(`/api/orders/admin/inventory/alerts/${alertId}/acknowledge`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to acknowledge alert');
      fetchAlerts();
    } catch (error) {
      console.error('Failed to acknowledge alert:', error);
    }
  };

  return (
    <AdminLayout>
      <Container>
        <Title>Inventory Management</Title>

        <StatsGrid>
          <StatCard>
            <StatValue>{stats.totalAlerts}</StatValue>
            <StatLabel>Total Alerts</StatLabel>
          </StatCard>
          <StatCard>
            <StatValue style={{ color: '#e74c3c' }}>
              {stats.highSeverity}
            </StatValue>
            <StatLabel>High Priority</StatLabel>
          </StatCard>
          <StatCard>
            <StatValue style={{ color: '#e67e22' }}>
              {stats.outOfStock}
            </StatValue>
            <StatLabel>Out of Stock</StatLabel>
          </StatCard>
        </StatsGrid>

        <Card>
          <h2 style={{ marginBottom: '20px', fontSize: '18px', fontWeight: 600 }}>
            Stock Alerts
          </h2>

          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>
              Loading alerts...
            </div>
          ) : alerts.length === 0 ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', color: '#999' }}>
              ✅ All products in stock
            </div>
          ) : (
            <div>
              {alerts.map(alert => (
                <AlertItem key={alert._id} $severity={alert.severity}>
                  <AlertContent>
                    <AlertTitle>
                      {alert.product}
                      {alert.alertType === 'out_of_stock' && ' (OUT OF STOCK)'}
                    </AlertTitle>
                    <AlertInfo>
                      Current: {alert.currentStock} units | Threshold: {alert.alertThreshold}
                    </AlertInfo>
                  </AlertContent>
                  <AlertActions>
                    {!alert.acknowledged && (
                      <Button onClick={() => handleAcknowledge(alert._id)}>
                        Mark as Read
                      </Button>
                    )}
                    <Button style={{ backgroundColor: '#27ae60' }}>
                      Restock
                    </Button>
                  </AlertActions>
                </AlertItem>
              ))}
            </div>
          )}
        </Card>
      </Container>
    </AdminLayout>
  );
};

export default AdminInventory;
