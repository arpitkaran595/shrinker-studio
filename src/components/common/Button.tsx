import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  icon,
  children,
  className = '',
  style,
  ...props
}) => {
  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return { backgroundColor: 'var(--accent-primary)', color: 'var(--text-inverse)', borderColor: 'transparent' };
      case 'success':
        return { backgroundColor: 'var(--color-success)', color: 'var(--text-inverse)', borderColor: 'transparent' };
      case 'danger':
        return { backgroundColor: 'var(--color-danger)', color: 'var(--text-inverse)', borderColor: 'transparent' };
      case 'ghost':
        return { backgroundColor: 'transparent', color: 'var(--text-secondary)', borderColor: 'transparent' };
      case 'secondary':
      default:
        return { backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', borderColor: 'var(--border-medium)' };
    }
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'sm':
        return { padding: '4px 10px', fontSize: 'var(--font-size-xs)', height: '28px' };
      case 'lg':
        return { padding: '10px 20px', fontSize: 'var(--font-size-base)', height: '44px' };
      case 'md':
      default:
        return { padding: '6px 14px', fontSize: 'var(--font-size-sm)', height: '34px' };
    }
  };

  return (
    <button
      className={`btn ${className}`}
      style={{
        ...getVariantStyles(),
        ...getSizeStyles(),
        ...style,
      }}
      {...props}
    >
      {icon && <span style={{ display: 'inline-flex', alignItems: 'center' }}>{icon}</span>}
      {children && <span>{children}</span>}
    </button>
  );
};
