import React from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { formatOrderReference } from '../../utils/orderReference';

interface Order {
  _id: string;
  orderNumber?: number | string | null;
  isDemo?: boolean;
  customer: string;
  total: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  createdAt: string;
}

interface RecentOrdersProps {
  orders: Order[];
}

const TableContainer = styled.div`
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;

  th {
    text-align: left;
    padding: 12px;
    background-color: #f8f9fa;
    border-bottom: 1px solid #e0e0e0;
    font-weight: 600;
    color: #666;
  }

  td {
    padding: 12px;
    border-bottom: 1px solid #e0e0e0;
  }

  tbody tr:hover {
    background-color: #f8f9fa;
  }
`;

const OrderLink = styled(Link)`
  color: #667eea;
  text-decoration: none;
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
`;

const StatusBadge = styled.span<{ $status: string }>`
  display: inline-block;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;

  ${props => {
    switch (props.$status) {
      case 'pending':
        return `background-color: #fff3cd; color: #856404;`;
      case 'confirmed':
        return `background-color: #d1ecf1; color: #0c5460;`;
      case 'shipped':
        return `background-color: #cfe2ff; color: #084298;`;
      case 'delivered':
        return `background-color: #d1e7dd; color: #0f5132;`;
      case 'cancelled':
        return `background-color: #f8d7da; color: #842029;`;
      default:
        return `background-color: #e0e0e0; color: #666;`;
    }
  }}
`;

const Amount = styled.span`
  font-weight: 600;
  color: #27ae60;
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 40px 20px;
  color: #999;
`;

const RecentOrders: React.FC<RecentOrdersProps> = ({ orders }) => {
  if (!orders || orders.length === 0) {
    return <EmptyState>No orders yet</EmptyState>;
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <TableContainer>
      <Table>
        <thead>
          <tr>
            <th>Order</th>
            <th>Customer</th>
            <th>Status</th>
            <th>Amount</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {orders.map(order => (
            <tr key={order._id}>
              <td>
                <OrderLink to={`/admin/orders/${order._id}`}>
                  {formatOrderReference(order.orderNumber, order.isDemo)}
                </OrderLink>
              </td>
              <td>{order.customer}</td>
              <td>
                <StatusBadge $status={order.status}>
                  {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                </StatusBadge>
              </td>
              <td>
                <Amount>${order.total.toFixed(2)}</Amount>
              </td>
              <td>{formatDate(order.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </TableContainer>
  );
};

export default RecentOrders;
