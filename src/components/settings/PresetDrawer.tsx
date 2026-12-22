import React from 'react';
import { CompressionPreset, CompressionSettings } from '../../core/types';
import { DEFAULT_PRESETS } from '../../core/presets/defaultPresets';
import { Sliders, Check } from 'lucide-react';

export interface PresetDrawerProps {
  currentSettings: CompressionSettings;
  onSelectPreset: (preset: CompressionPreset) => void;
  onCustomClick: () => void;
  isCustomActive: boolean;
}

export const PresetDrawer: React.FC<PresetDrawerProps> = ({
  currentSettings,
  onSelectPreset,
  onCustomClick,
  isCustomActive,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Compression Target Presets
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {DEFAULT_PRESETS.map((preset) => {
          const isSelected = !isCustomActive && currentSettings.outputContainer === preset.settings.outputContainer && currentSettings.mode === preset.settings.mode;

          return (
            <div
              key={preset.id}
              onClick={() => onSelectPreset(preset)}
              style={{
                backgroundColor: isSelected ? 'var(--accent-primary-subtle)' : 'var(--bg-surface)',
                border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                borderRadius: 'var(--radius-md)',
                padding: '12px 14px',
                cursor: 'pointer',
                transition: 'all var(--transition-fast)',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                  {preset.name}
                </div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {preset.description}
                </div>
              </div>
              {isSelected && <Check size={16} color="var(--accent-primary)" style={{ marginTop: '2px' }} />}
            </div>
          );
        })}

        <div
          onClick={onCustomClick}
          style={{
            backgroundColor: isCustomActive ? 'var(--accent-primary-subtle)' : 'var(--bg-surface)',
            border: `1px solid ${isCustomActive ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '12px 14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            transition: 'all var(--transition-fast)',
          }}
        >
          <Sliders size={18} color={isCustomActive ? 'var(--accent-primary)' : 'var(--text-secondary)'} />
          <div>
            <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, color: isCustomActive ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
              Custom Encoder Controls
            </div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>
              Fine-tune CRF, resolution, FPS, bitrate, and audio streams.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
