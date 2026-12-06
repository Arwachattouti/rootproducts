import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import AdminLayout from '../../components/admin/AdminLayout';

interface Return {
  _id: string;
  orderNumber: string;
  customer: string;
  reason: string;
  status: 'requested' | 'approved' | 'rejected';
  refundAmount: number;
  createdAt: string;
}

const Container = styled.div`
  padding: 24px;
  background-color: #f5f5f5;
  min-height: 100vh;
`;

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
`;

const Title = styled.h1`
  font-size: 28px;
  font-weight: 600;
  color: #333;
`;

const FilterSelect = styled.select`
  padding: 10px 16px;
  border: 1px solid #ddd;
  border-radius: 4px;
`;

const Card = styled.div`
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  overflow: hidden;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;

  th {
    text-align: left;
    padding: 12px 16px;
    background-color: #f8f9fa;
    border-bottom: 1px solid #e0e0e0;
    font-weight: 600;
  }

  td {
    padding: 12px 16px;
    border-bottom: 1px solid #e0e0e0;
  }
`;

const StatusBadge = styled.span<{ $status: string }>`
  display: inline-block;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  background-color: #d1ecf1;
  color: #0c5460;
`;

const ActionButton = styled.button`
  padding: 6px 12px;
  background-color: #667eea;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  margin-right: 6px;
  font-size: 12px;
`;

const AdminReturns: React.FC = () => {
  const [returns, setReturns] = useState<Return[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');

  useEffect(() => {
    fetchReturns();
  }, [status]);

  const fetchReturns = async () => {
    try {
      setLoading(true);
      const params = status !== 'all' ? `?status=${status}` : '';
      const response = await fetch(`/api/returns${params}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to fetch returns');
      const data = await response.json();
      setReturns(data.data || data.returns || []);
    } catch (error) {
      console.error('Failed to fetch returns:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout>
      <Container>
        <Header>
          <Title>Return Requests</Title>
          <FilterSelect
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="requested">Requested</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </FilterSelect>
        </Header>

        <Card>
          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>
              Loading returns...
            </div>
          ) : returns.length === 0 ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', color: '#999' }}>
              No return requests
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <Table>
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Refund</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {returns.map(ret => (
                    <tr key={ret._id}>
                      <td>{ret.orderNumber}</td>
                      <td>{ret.customer}</td>
                      <td>{ret.reason}</td>
                      <td>
                        <StatusBadge $status={ret.status}>
                          {ret.status}
                        </StatusBadge>
                      </td>
                      <td>${ret.refundAmount.toFixed(2)}</td>
                      <td>
                        <ActionButton>Approve</ActionButton>
                        <ActionButton style={{ backgroundColor: '#e74c3c' }}>
                          Reject
                        </ActionButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card>
      </Container>
    </AdminLayout>
  );
};

export default AdminReturns;
