import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import styled from 'styled-components';

interface SidebarProps {
  onClose?: () => void;
}

const SidebarContainer = styled.div`
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #2c3e50;
  color: white;
`;

const Logo = styled.div`
  padding: 20px;
  border-bottom: 1px solid #34495e;
  font-size: 20px;
  font-weight: 600;
  text-align: center;
  background-color: #1a252f;
`;

const NavMenu = styled.nav`
  flex: 1;
  padding: 20px 0;
  overflow-y: auto;
`;

const NavSection = styled.div`
  margin-bottom: 30px;

  &:first-child {
    margin-bottom: 20px;
  }
`;

const NavSectionTitle = styled.div`
  padding: 10px 20px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  color: #95a5a6;
  letter-spacing: 1px;
`;

const NavItem = styled(Link)<{ $active?: boolean }>`
  display: flex;
  align-items: center;
  padding: 12px 20px;
  color: ${props => (props.$active ? '#fff' : '#bdc3c7')};
  text-decoration: none;
  transition: all 0.3s ease;
  background-color: ${props => (props.$active ? '#3498db' : 'transparent')};
  border-left: 3px solid ${props => (props.$active ? '#2980b9' : 'transparent')};

  &:hover {
    background-color: #34495e;
    color: #fff;
    padding-left: 24px;
  }

  svg {
    width: 20px;
    height: 20px;
    margin-right: 12px;
  }
`;

const Footer = styled.div`
  padding: 20px;
  border-top: 1px solid #34495e;
  font-size: 12px;
  color: #95a5a6;
  text-align: center;
`;

const LogoutButton = styled.button`
  width: 100%;
  padding: 10px;
  background-color: #e74c3c;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background-color 0.3s ease;

  &:hover {
    background-color: #c0392b;
  }
`;

const Sidebar: React.FC<SidebarProps> = ({ onClose }) => {
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    window.location.href = '/login';
  };

  return (
    <SidebarContainer>
      <Logo>🌱 Root Admin</Logo>

      <NavMenu>
        <NavSection>
          <NavItem to="/admin" $active={isActive('/admin')}>
            📊 Dashboard
          </NavItem>
          <NavItem to="/admin/orders" $active={isActive('/admin/orders')}>
            📦 Orders
          </NavItem>
          <NavItem to="/admin/products" $active={isActive('/admin/products')}>
            🛍️ Products
          </NavItem>
        </NavSection>

        <NavSection>
          <NavSectionTitle>Operations</NavSectionTitle>
          <NavItem to="/admin/inventory" $active={isActive('/admin/inventory')}>
            📈 Inventory
          </NavItem>
          <NavItem to="/admin/returns" $active={isActive('/admin/returns')}>
            ↩️ Returns
          </NavItem>
          <NavItem to="/admin/analytics" $active={isActive('/admin/analytics')}>
            📊 Analytics
          </NavItem>
        </NavSection>

        <NavSection>
          <NavSectionTitle>System</NavSectionTitle>
          <NavItem to="/admin/users" $active={isActive('/admin/users')}>
            👥 Users
          </NavItem>
          <NavItem to="/admin/settings" $active={isActive('/admin/settings')}>
            ⚙️ Settings
          </NavItem>
        </NavSection>
      </NavMenu>

      <Footer>
        <div style={{ marginBottom: '12px' }}>Root Products Admin</div>
        <LogoutButton onClick={handleLogout}>Logout</LogoutButton>
      </Footer>
    </SidebarContainer>
  );
};

export default Sidebar;
