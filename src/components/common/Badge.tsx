import React from 'react';

export interface BadgeProps {
  variant?: 'default' | 'success' | 'warning' | 'info' | 'danger';
  children: React.ReactNode;
  icon?: React.ReactNode;
  style?: React.CSSProperties;
}

export const Badge: React.FC<BadgeProps> = ({ variant = 'default', children, icon, style }) => {
  const getBadgeClass = () => {
    switch (variant) {
      case 'success':
        return 'badge-success';
      case 'warning':
        return 'badge-warning';
      case 'info':
        return 'badge-info';
      case 'danger':
        return 'badge-danger';
      default:
        return '';
    }
  };

  return (
    <span className={`badge ${getBadgeClass()}`} style={style}>
      {icon && <span style={{ display: 'inline-flex', alignItems: 'center' }}>{icon}</span>}
      {children}
    </span>
  );
};
