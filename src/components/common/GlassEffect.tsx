import React from 'react';

export interface GlassEffectProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  variant?: 'panel' | 'card' | 'floating' | 'dropdown' | 'modal';
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  id?: string;
}

export const GlassEffect: React.FC<GlassEffectProps> = ({
  children,
  className = '',
  style,
  variant = 'panel',
  onClick,
  id,
}) => {
  return (
    <div
      id={id}
      className={`glass-panel glass-effect glass-variant-${variant} ${className}`}
      style={style}
      onClick={onClick}
    >
      <div className="glass-specular-edge" />
      <div className="glass-inner-highlight" />
      <div className="glass-content-relative">{children}</div>
    </div>
  );
};
