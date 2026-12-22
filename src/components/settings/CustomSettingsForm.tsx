import React from 'react';
import { CompressionSettings, CompressionMode, VideoContainerFormat, VideoCodecType, AudioCodecType, ProcessingEngineType } from '../../core/types';

export interface CustomSettingsFormProps {
  settings: CompressionSettings;
  onChange: (newSettings: CompressionSettings) => void;
}

export const CustomSettingsForm: React.FC<CustomSettingsFormProps> = ({ settings, onChange }) => {
  const updateSetting = <K extends keyof CompressionSettings>(key: K, value: CompressionSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: 'var(--font-size-sm)' }}>
      {/* Compression Mode */}
      <div>
        <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Compression Mode</label>
        <select
          value={settings.mode}
          onChange={(e) => updateSetting('mode', e.target.value as CompressionMode)}
          style={{
            width: '100%',
            padding: '8px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-medium)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <option value="balanced">Balanced (Recommended)</option>
          <option value="target-size">Target File Size (MB)</option>
          <option value="target-percent">Target Size Percentage (%)</option>
          <option value="constant-quality">Constant Quality (CRF)</option>
          <option value="max-compression">Maximum Compression</option>
          <option value="fast-compression">Fast Compression</option>
        </select>
      </div>

      {/* Target Size Inputs */}
      {settings.mode === 'target-size' && (
        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Target Size (MB)</label>
          <input
            type="number"
            min="1"
            max="9999999"
            value={settings.targetSizeMB || 25}
            onChange={(e) => updateSetting('targetSizeMB', Number(e.target.value))}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-surface)',
            }}
          />
        </div>
      )}

      {settings.mode === 'target-percent' && (
        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Target Percentage (% of original)</label>
          <input
            type="number"
            min="10"
            max="95"
            value={settings.targetPercent || 50}
            onChange={(e) => updateSetting('targetPercent', Number(e.target.value))}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-surface)',
            }}
          />
        </div>
      )}

      {settings.mode === 'constant-quality' && (
        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>CRF Quality (0 = Lossless, 51 = Smallest)</label>
          <input
            type="range"
            min="16"
            max="35"
            value={settings.crf || 23}
            onChange={(e) => updateSetting('crf', Number(e.target.value))}
            style={{ width: '100%', cursor: 'pointer' }}
          />
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>Current CRF: {settings.crf || 23}</div>
        </div>
      )}

      {/* Output Container & Video Codec */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Output Container</label>
          <select
            value={settings.outputContainer}
            onChange={(e) => updateSetting('outputContainer', e.target.value as VideoContainerFormat)}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <option value="mp4">MP4</option>
            <option value="webm">WEBM</option>
            <option value="mkv">MKV</option>
            <option value="avi">AVI</option>
            <option value="mov">MOV</option>
          </select>
        </div>

        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Video Codec</label>
          <select
            value={settings.videoCodec}
            onChange={(e) => updateSetting('videoCodec', e.target.value as VideoCodecType)}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <option value="h264">H.264 / AVC</option>
            <option value="h265">H.265 / HEVC</option>
            <option value="vp9">VP9</option>
            <option value="av1">AV1</option>
          </select>
        </div>
      </div>

      {/* Resolution & FPS */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Target Resolution</label>
          <select
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'original') updateSetting('resolution', { width: 0, height: 0, maintainAspectRatio: true });
              else if (val === '4k') updateSetting('resolution', { width: 3840, height: 2160, maintainAspectRatio: true });
              else if (val === '1080p') updateSetting('resolution', { width: 1920, height: 1080, maintainAspectRatio: true });
              else if (val === '720p') updateSetting('resolution', { width: 1280, height: 720, maintainAspectRatio: true });
              else if (val === '480p') updateSetting('resolution', { width: 854, height: 480, maintainAspectRatio: true });
            }}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <option value="original">Keep Original</option>
            <option value="1080p">1080p Full HD</option>
            <option value="720p">720p HD</option>
            <option value="480p">480p SD</option>
            <option value="4k">4K Ultra HD</option>
          </select>
        </div>

        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Frame Rate (FPS)</label>
          <select
            value={settings.fps}
            onChange={(e) => updateSetting('fps', Number(e.target.value))}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <option value={0}>Keep Original</option>
            <option value={60}>60 FPS</option>
            <option value={30}>30 FPS</option>
            <option value={24}>24 FPS</option>
          </select>
        </div>
      </div>

      {/* Audio Stream Options */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Audio Track</label>
          <select
            value={settings.audioAction}
            onChange={(e) => updateSetting('audioAction', e.target.value as 'convert' | 'keep' | 'remove')}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <option value="convert">Convert Audio</option>
            <option value="keep">Keep Source Audio</option>
            <option value="remove">Remove Audio (Mute)</option>
          </select>
        </div>

        <div>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Audio Codec & Bitrate</label>
          <select
            value={settings.audioCodec}
            onChange={(e) => updateSetting('audioCodec', e.target.value as AudioCodecType)}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <option value="aac">AAC (128 kbps)</option>
            <option value="opus">Opus (128 kbps)</option>
            <option value="mp3">MP3 (128 kbps)</option>
          </select>
        </div>
      </div>

      {/* Engine Router Override */}
      <div>
        <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Engine Routing</label>
        <select
          value={settings.preferredEngine}
          onChange={(e) => updateSetting('preferredEngine', e.target.value as ProcessingEngineType)}
          style={{
            width: '100%',
            padding: '8px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-medium)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <option value="hybrid-auto">Auto (WebCodecs GPU + WASM Fallback)</option>
          <option value="webcodecs">Force WebCodecs (Hardware GPU)</option>
          <option value="ffmpeg-wasm">Force FFmpeg WASM (Universal)</option>
        </select>
      </div>
    </div>
  );
};
