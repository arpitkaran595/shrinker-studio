import React, { useRef, useState } from 'react';
import { Modal } from '../common/Modal';
import { QueueItem } from '../../core/types';
import { Button } from '../common/Button';
import { Download, FileText, Play, Pause } from 'lucide-react';
import { StreamWriter } from '../../core/storage/StreamWriter';
import { BatchExportManager } from '../../core/storage/exportManager';

export interface VideoCompareModalProps {
  item: QueueItem | null;
  onClose: () => void;
}

export const VideoCompareModal: React.FC<VideoCompareModalProps> = ({ item, onClose }) => {
  const originalVideoRef = useRef<HTMLVideoElement>(null);
  const compressedVideoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sliderPos, setSliderPos] = useState(50); // Split slider percentage

  if (!item || !item.outputUrl) return null;

  const originalUrl = URL.createObjectURL(item.file);
  const originalSizeMB = (item.file.size / 1024 / 1024).toFixed(2);
  const compressedSizeMB = item.outputFilesize ? (item.outputFilesize / 1024 / 1024).toFixed(2) : '0';

  const handlePlayPause = () => {
    if (originalVideoRef.current && compressedVideoRef.current) {
      if (isPlaying) {
        originalVideoRef.current.pause();
        compressedVideoRef.current.pause();
        setIsPlaying(false);
      } else {
        originalVideoRef.current.play();
        compressedVideoRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const handleSave = () => {
    if (item.outputBlob) {
      const ext = item.settings.outputContainer || 'mp4';
      const defaultName = `${item.file.name.split('.')[0]}_compressed.${ext}`;
      StreamWriter.saveToDisk(item.outputBlob, defaultName);
    }
  };

  return (
    <Modal isOpen={!!item} onClose={onClose} title={`Compression Compare: ${item.file.name}`} maxWidth="900px">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Stat Highlights */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '12px',
            background: 'var(--bg-subtle)',
            padding: '16px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>Original Size</div>
            <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700 }}>{originalSizeMB} MB</div>
          </div>
          <div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>Compressed Size</div>
            <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, color: 'var(--color-success)' }}>
              {compressedSizeMB} MB
            </div>
          </div>
          <div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>Space Saved</div>
            <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, color: 'var(--accent-primary)' }}>
              {item.compressionRatio || 0}%
            </div>
          </div>
          <div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>Engine Used</div>
            <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, textTransform: 'uppercase', marginTop: '2px' }}>
              {item.engineUsed || 'WebCodecs'}
            </div>
          </div>
        </div>

        {/* Video Comparison Player */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '380px',
            backgroundColor: '#000',
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden',
            display: 'flex',
          }}
        >
          {/* Side by side split player */}
          <div style={{ width: `${sliderPos}%`, height: '100%', position: 'relative', overflow: 'hidden', borderRight: '2px solid var(--accent-primary)' }}>
            <video
              ref={originalVideoRef}
              src={originalUrl}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              muted
              loop
            />
            <div style={{ position: 'absolute', top: 12, left: 12, background: 'rgba(0,0,0,0.7)', color: '#fff', padding: '4px 10px', borderRadius: '4px', fontSize: '12px' }}>
              Original ({originalSizeMB} MB)
            </div>
          </div>

          <div style={{ flex: 1, height: '100%', position: 'relative', overflow: 'hidden' }}>
            <video
              ref={compressedVideoRef}
              src={item.outputUrl}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              muted
              loop
            />
            <div style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(22,163,74,0.85)', color: '#fff', padding: '4px 10px', borderRadius: '4px', fontSize: '12px' }}>
              Compressed ({compressedSizeMB} MB)
            </div>
          </div>
        </div>

        {/* Controls Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Button onClick={handlePlayPause} variant="primary" icon={isPlaying ? <Pause size={16} /> : <Play size={16} />}>
              {isPlaying ? 'Pause Sync Playback' : 'Play Both Videos'}
            </Button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 'var(--font-size-xs)' }}>
              <span>Split Ratio:</span>
              <input
                type="range"
                min="10"
                max="90"
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                style={{ cursor: 'pointer' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <Button onClick={() => BatchExportManager.exportItemLogs(item)} variant="secondary" icon={<FileText size={16} />}>
              Export Logs
            </Button>
            <Button onClick={handleSave} variant="success" icon={<Download size={16} />}>
              Save Compressed Video
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
