import { useEffect, useState } from 'react';
import { queueManager } from './core/queue/QueueManager';
import { QueueItem, CompressionSettings, CompressionPreset } from './core/types';
import { DEFAULT_PRESETS } from './core/presets/defaultPresets';
import { QueueList } from './components/queue/QueueList';
import { PresetDrawer } from './components/settings/PresetDrawer';
import { CustomSettingsForm } from './components/settings/CustomSettingsForm';
import { VideoCompareModal } from './components/preview/VideoCompareModal';
import { KineticGrid } from './components/background/KineticGrid';
import { 
  Film, 
  Lock, 
  ShieldCheck, 
  Cpu, 
  Sliders,
  PanelRight
} from 'lucide-react';
import { probeSystemCapabilities } from './core/architecture/capabilities';

export default function App() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [currentSettings, setCurrentSettings] = useState<CompressionSettings>(DEFAULT_PRESETS[0].settings);
  const [isCustomSettings, setIsCustomSettings] = useState(false);
  const [showSidePanel, setShowSidePanel] = useState(true);
  const [previewItem, setPreviewItem] = useState<QueueItem | null>(null);

  useEffect(() => {
    // Subscribe to task queue state machine updates
    const unsubscribe = queueManager.subscribe((newItems) => {
      setItems(newItems);
    });

    // Probe hardware capabilities on launch
    probeSystemCapabilities();

    return () => unsubscribe();
  }, []);

  const handleFilesSelected = (files: File[]) => {
    queueManager.addFiles(files, currentSettings);
  };

  const handleSelectPreset = (preset: CompressionPreset) => {
    setIsCustomSettings(false);
    setCurrentSettings(preset.settings);
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', fontFamily: 'var(--font-family)' }}>
      {/* Layer 1: Ambient Lighting Base */}
      <div className="radial-gradient-bg" />

      {/* Layer 2: Transparent Interactive Physics Grid */}
      <KineticGrid />

      {/* Layer 3: Main Desktop Creative Studio Workspace */}
      <div className="desktop-workspace">
        {/* Floating Top Navigation Header */}
        <header className="app-header glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #6366f1 0%, #3b82f6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 4px 16px rgba(99, 102, 241, 0.25)',
              }}
            >
              <Film size={18} />
            </div>
            <div>
              <div style={{ fontSize: 'var(--font-size-base)', fontWeight: 700, letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Shrinker Studio
                <span className="badge badge-info">Native Desktop Edition</span>
                <span className="badge badge-success" style={{ gap: '4px' }}>
                  <Lock size={10} /> 100% Local GPU
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              className="btn btn-secondary"
              onClick={() => setShowSidePanel(!showSidePanel)}
              style={{ padding: '5px 14px', fontSize: 'var(--font-size-xs)' }}
            >
              <PanelRight size={14} /> Side Inspector Panel
            </button>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              World-Class Desktop Studio
            </span>
          </div>
        </header>

        {/* Main Desktop Split Layout */}
        <div className="desktop-body">
          {/* Center Main Workspace Area */}
          <main className="app-center-workspace">
            <QueueList
              items={items}
              onFilesSelected={handleFilesSelected}
              onPreviewCompare={(item) => setPreviewItem(item)}
            />
          </main>

          {/* Right Side Inspector / Settings Panel */}
          {showSidePanel && (
            <aside className="app-side-inspector glass-panel">
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className={`btn ${!isCustomSettings ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setIsCustomSettings(false)}
                  style={{ flex: 1, fontSize: 'var(--font-size-xs)' }}
                >
                  Presets
                </button>
                <button
                  className={`btn ${isCustomSettings ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setIsCustomSettings(true)}
                  style={{ flex: 1, fontSize: 'var(--font-size-xs)' }}
                >
                  <Sliders size={12} /> Custom
                </button>
              </div>

              {!isCustomSettings ? (
                <PresetDrawer
                  currentSettings={currentSettings}
                  onSelectPreset={handleSelectPreset}
                  onCustomClick={() => setIsCustomSettings(true)}
                  isCustomActive={isCustomSettings}
                />
              ) : (
                <CustomSettingsForm settings={currentSettings} onChange={(newS) => setCurrentSettings(newS)} />
              )}

              <div
                style={{
                  marginTop: 'auto',
                  padding: '14px',
                  background: 'rgba(255, 255, 255, 0.025)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 'var(--font-size-xs)',
                }}
              >
                <div style={{ fontWeight: 600, color: 'var(--accent-primary-hover)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={14} color="var(--color-success)" /> Hardware Acceleration Active
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  WebCodecs GPU Engine. Zero server uploads.
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* Video Comparison Modal */}
        <VideoCompareModal item={previewItem} onClose={() => setPreviewItem(null)} />

        {/* Floating Footer Statusbar */}
        <footer className="app-statusbar glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span>Engine: <strong style={{ color: 'var(--color-success)' }}>WebCodecs GPU Active</strong></span>
            <span>•</span>
            <span>Queue Count: {items.length} Files</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span><Cpu size={12} style={{ display: 'inline', marginRight: '4px' }} /> Hardware Acceleration Active</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
