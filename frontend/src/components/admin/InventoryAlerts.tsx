import React from 'react';
import styled from 'styled-components';

interface Alert {
  _id: string;
  product: string;
  currentStock: number;
  alertThreshold: number;
  severity: 'low' | 'medium' | 'high';
  alertType: 'low_stock' | 'out_of_stock';
  createdAt: string;
}

interface InventoryAlertsProps {
  alerts: Alert[];
}

const AlertsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const AlertItem = styled.div<{ $severity: string }>`
  padding: 12px;
  border-radius: 4px;
  border-left: 3px solid;
  background-color: ${props => {
    switch (props.$severity) {
      case 'high':
        return '#ffebee';
      case 'medium':
        return '#fff3e0';
      case 'low':
        return '#f3e5f5';
      default:
        return '#f5f5f5';
    }
  }};
  border-left-color: ${props => {
    switch (props.$severity) {
      case 'high':
        return '#e74c3c';
      case 'medium':
        return '#f39c12';
      case 'low':
        return '#9b59b6';
      default:
        return '#999';
    }
  }};
`;

const AlertContent = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const ProductName = styled.div`
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
`;

const AlertInfo = styled.div`
  font-size: 12px;
  color: #666;
`;

const StockDisplay = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const StockValue = styled.span`
  font-weight: 600;
  font-size: 16px;
  color: #333;
`;

const SeverityBadge = styled.span<{ $severity: string }>`
  display: inline-block;
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  color: white;
  background-color: ${props => {
    switch (props.$severity) {
      case 'high':
        return '#e74c3c';
      case 'medium':
        return '#f39c12';
      case 'low':
        return '#9b59b6';
      default:
        return '#999';
    }
  }};
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 40px 20px;
  color: #999;
`;

const RestockButton = styled.button`
  padding: 6px 12px;
  background-color: #667eea;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;

  &:hover {
    background-color: #5568d3;
  }
`;

const InventoryAlerts: React.FC<InventoryAlertsProps> = ({ alerts }) => {
  if (!alerts || alerts.length === 0) {
    return <EmptyState>✅ All products in stock</EmptyState>;
  }

  return (
    <AlertsList>
      {alerts.map(alert => (
        <AlertItem key={alert._id} $severity={alert.severity}>
          <AlertContent>
            <div style={{ flex: 1 }}>
              <ProductName>
                {alert.product}
                {alert.alertType === 'out_of_stock' && ' (Out of Stock)'}
              </ProductName>
              <AlertInfo>
                Threshold: {alert.alertThreshold} units
              </AlertInfo>
            </div>
            <StockDisplay>
              <div style={{ textAlign: 'right', marginRight: '16px' }}>
                <StockValue>{alert.currentStock}</StockValue>
                <div style={{ fontSize: '11px', color: '#666' }}>units</div>
              </div>
              <SeverityBadge $severity={alert.severity}>
                {alert.severity}
              </SeverityBadge>
            </StockDisplay>
          </AlertContent>
          <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'flex-end' }}>
            <RestockButton>Restock</RestockButton>
          </div>
        </AlertItem>
      ))}
    </AlertsList>
  );
};

export default InventoryAlerts;
