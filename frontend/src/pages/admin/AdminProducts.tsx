import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import AdminLayout from '../../components/admin/AdminLayout';

interface Product {
  _id: string;
  name: string;
  sku: string;
  price: number;
  countInStock: number;
  category: string;
  rating: number;
  reviews: number;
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

const Button = styled.button`
  padding: 10px 16px;
  background-color: #27ae60;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 600;

  &:hover {
    background-color: #229954;
  }
`;

const Controls = styled.div`
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
`;

const SearchInput = styled.input`
  padding: 10px 16px;
  border: 1px solid #ddd;
  border-radius: 4px;
  flex: 1;
  max-width: 300px;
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

  tbody tr:hover {
    background-color: #f8f9fa;
  }
`;

const StockBadge = styled.span<{ $low?: boolean }>`
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  background-color: ${props => (props.$low ? '#ffebee' : '#e8f5e9')};
  color: ${props => (props.$low ? '#c62828' : '#2e7d32')};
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

const AdminProducts: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchProducts();
  }, [search]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = search ? `?search=${search}` : '';
      const response = await fetch(`/api/products${params}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to fetch products');
      const data = await response.json();
      setProducts(Array.isArray(data) ? data : (data.data || data.products || []));
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout>
      <Container>
        <Header>
          <Title>Products Management</Title>
          <Button>+ Add Product</Button>
        </Header>

        <Controls>
          <SearchInput
            type="text"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Controls>

        <Card>
          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>
              Loading products...
            </div>
          ) : products.length === 0 ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', color: '#999' }}>
              No products found
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <Table>
                <thead>
                  <tr>
                    <th>Product Name</th>
                    <th>SKU</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Rating</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map(product => (
                    <tr key={product._id}>
                      <td style={{ fontWeight: 500 }}>{product.name}</td>
                      <td style={{ fontSize: '12px', color: '#999' }}>
                        {product.sku}
                      </td>
                      <td>{product.category}</td>
                      <td style={{ fontWeight: 600, color: '#27ae60' }}>
                        ${product.price.toFixed(2)}
                      </td>
                      <td>
                        <StockBadge $low={product.countInStock < 10}>
                          {product.countInStock} units
                        </StockBadge>
                      </td>
                      <td>
                        {product.rating.toFixed(1)} ⭐ ({product.reviews})
                      </td>
                      <td>
                        <ActionButton>Edit</ActionButton>
                        <ActionButton style={{ backgroundColor: '#e74c3c' }}>
                          Delete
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

export default AdminProducts;
