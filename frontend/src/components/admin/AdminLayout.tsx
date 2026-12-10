import React, { useState } from 'react';
import styled from 'styled-components';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

interface AdminLayoutProps {
  children: React.ReactNode;
}

const LayoutContainer = styled.div`
  display: flex;
  height: 100vh;
  background-color: #f5f5f5;
`;

const MainContent = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: auto;
`;

const SidebarWrapper = styled.div<{ sidebarOpen: boolean }>`
  width: 250px;
  background-color: #2c3e50;
  color: white;
  overflow-y: auto;
  position: sticky;
  top: 0;
  height: 100vh;

  @media (max-width: 768px) {
    position: fixed;
    left: 0;
    top: 0;
    height: 100vh;
    z-index: 100;
    transform: ${(props) => (props.sidebarOpen ? 'translateX(0)' : 'translateX(-100%)')};
    width: 250px;
    transition: transform 0.3s ease;
  }
`;

const ContentArea = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
`;

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <LayoutContainer>
      <SidebarWrapper sidebarOpen={sidebarOpen}>
        <Sidebar onClose={() => setSidebarOpen(false)} />
      </SidebarWrapper>

      <MainContent>
        <TopBar onMenuClick={toggleSidebar} />
        <ContentArea>{children}</ContentArea>
      </MainContent>
    </LayoutContainer>
  );
};

export default AdminLayout;
