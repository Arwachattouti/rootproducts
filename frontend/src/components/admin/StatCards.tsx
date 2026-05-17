import React from 'react';
import styled from 'styled-components';

interface StatCardsProps {
  title: string;
  value: string | number;
  icon?: string;
  trend?: string;
  color?: string;
}

const Card = styled.div<{ $color?: string }>`
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  border-left: 4px solid ${props => props.$color || '#667eea'};
  transition: all 0.3s ease;

  &:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    transform: translateY(-2px);
  }
`;

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
`;

const Title = styled.div`
  font-size: 14px;
  color: #666;
  font-weight: 500;
`;

const Icon = styled.div`
  font-size: 28px;
`;

const Value = styled.div`
  font-size: 28px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
`;

const Trend = styled.div<{ $positive?: boolean }>`
  font-size: 12px;
  color: ${props => (props.$positive ? '#27ae60' : '#e74c3c')};
  font-weight: 500;

  &::before {
    content: ${props => (props.$positive ? '"↑"' : '"↓"')};
    margin-right: 4px;
  }
`;

const StatCards: React.FC<StatCardsProps> = ({
  title,
  value,
  icon,
  trend,
  color
}) => {
  const isTrendPositive = !trend?.includes('Requires');

  return (
    <Card $color={color}>
      <Header>
        <Title>{title}</Title>
        {icon && <Icon>{icon}</Icon>}
      </Header>
      <Value>{value}</Value>
      {trend && <Trend $positive={isTrendPositive}>{trend}</Trend>}
    </Card>
  );
};

export default StatCards;
