import React from 'react';

export interface ProgressBarProps {
  percentage: number;
  height?: number;
  color?: string;
  showText?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  percentage,
  height = 6,
  color = 'var(--accent-primary)',
  showText = false,
}) => {
  const clamped = Math.min(100, Math.max(0, percentage));

  return (
    <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px' }}>
      <div
        style={{
          flex: 1,
          height: `${height}px`,
          backgroundColor: 'var(--bg-stone)',
          borderRadius: '9999px',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${clamped}%`,
            backgroundColor: color,
            borderRadius: '9999px',
            transition: 'width 200ms ease-out',
          }}
        />
      </div>
      {showText && (
        <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--text-secondary)', minWidth: '36px', textAlign: 'right' }}>
          {clamped}%
        </span>
      )}
    </div>
  );
};
