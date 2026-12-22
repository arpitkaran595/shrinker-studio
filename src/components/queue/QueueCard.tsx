import React from 'react';
import { QueueItem } from '../../core/types';
import { ProgressBar } from '../common/ProgressBar';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Trash2, 
  Eye, 
  Download, 
  ArrowUp, 
  ArrowDown, 
  AlertTriangle, 
  CheckCircle2,
  Film
} from 'lucide-react';
import { queueManager } from '../../core/queue/QueueManager';
import { StreamWriter } from '../../core/storage/StreamWriter';

export interface QueueCardProps {
  item: QueueItem;
  onPreviewCompare: (item: QueueItem) => void;
}

export const QueueCard: React.FC<QueueCardProps> = ({ item, onPreviewCompare }) => {
  const originalSizeMB = (item.file.size / 1024 / 1024).toFixed(2);
  const compressedSizeMB = item.outputFilesize ? (item.outputFilesize / 1024 / 1024).toFixed(2) : null;

  const getStatusBadge = () => {
    switch (item.status) {
      case 'completed':
        return <Badge variant="success" icon={<CheckCircle2 size={12} />}>Completed</Badge>;
      case 'processing':
        return <Badge variant="info">Encoding ({item.progress.percentage}%)</Badge>;
      case 'paused':
        return <Badge variant="warning">Paused</Badge>;
      case 'queued':
        return <Badge variant="default">Queued</Badge>;
      case 'analyzing':
        return <Badge variant="default">Analyzing</Badge>;
      case 'error':
        return <Badge variant="danger" icon={<AlertTriangle size={12} />}>Failed</Badge>;
      case 'cancelled':
        return <Badge variant="warning">Cancelled</Badge>;
      default:
        return null;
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
    <div
      className="queue-card-animate"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        boxShadow: 'var(--shadow-xs)',
        transition: 'all var(--transition-fast)',
      }}
    >
      {/* Top Header Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflow: 'hidden' }}>
          {/* Thumbnail Preview */}
          <div
            style={{
              width: '64px',
              height: '44px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: '#000',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {item.metadata?.thumbnailUrl ? (
              <img src={item.metadata.thumbnailUrl} alt={item.file.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <Film size={20} color="var(--text-muted)" />
            )}
          </div>

          <div style={{ minWidth: 0 }}>
            <h4
              style={{
                fontSize: 'var(--font-size-base)',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {item.file.name}
            </h4>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)', display: 'flex', gap: '8px' }}>
              <span>{originalSizeMB} MB</span>
              {item.metadata && (
                <>
                  <span>•</span>
                  <span>{item.metadata.width}x{item.metadata.height}</span>
                  <span>•</span>
                  <span>{item.metadata.duration.toFixed(1)}s</span>
                  <span>•</span>
                  <span style={{ textTransform: 'uppercase' }}>{item.metadata.format}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {getStatusBadge()}
          <Button size="sm" variant="ghost" onClick={() => queueManager.moveItem(item.id, 'up')} icon={<ArrowUp size={14} />} />
          <Button size="sm" variant="ghost" onClick={() => queueManager.moveItem(item.id, 'down')} icon={<ArrowDown size={14} />} />
          <Button size="sm" variant="ghost" onClick={() => queueManager.removeItem(item.id)} icon={<Trash2 size={14} />} />
        </div>
      </div>

      {/* Progress Bar Row */}
      {item.status === 'processing' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <ProgressBar percentage={item.progress.percentage} showText />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)' }}>
            <span>Phase: {item.progress.currentPhase} • Speed: {item.progress.encodingSpeed}x</span>
            <span>ETA: {item.progress.etaSeconds}s</span>
          </div>
        </div>
      )}

      {/* Completed Savings Row */}
      {item.status === 'completed' && compressedSizeMB && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--color-success-subtle)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid rgba(22, 163, 74, 0.2)',
          }}
        >
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-success)' }}>
            Compressed: <strong>{compressedSizeMB} MB</strong> ({item.compressionRatio}% Space Saved) via {item.engineUsed}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button size="sm" variant="secondary" onClick={() => onPreviewCompare(item)} icon={<Eye size={14} />}>
              Compare
            </Button>
            <Button size="sm" variant="success" onClick={handleSave} icon={<Download size={14} />}>
              Save Video
            </Button>
          </div>
        </div>
      )}

      {/* Error Details Row */}
      {item.status === 'error' && item.errorDetails && (
        <div
          style={{
            background: 'var(--color-danger-subtle)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid rgba(220, 38, 38, 0.2)',
            fontSize: 'var(--font-size-xs)',
            color: 'var(--color-danger)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>Error: {item.errorDetails.reason}</span>
          <Button size="sm" variant="danger" onClick={() => queueManager.retryTask(item.id)} icon={<RotateCcw size={14} />}>
            Retry
          </Button>
        </div>
      )}

      {/* Task Control Actions */}
      {(item.status === 'processing' || item.status === 'paused') && (
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          {item.status === 'processing' ? (
            <Button size="sm" variant="secondary" onClick={() => queueManager.pauseTask(item.id)} icon={<Pause size={14} />}>
              Pause
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => queueManager.resumeTask(item.id)} icon={<Play size={14} />}>
              Resume
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => queueManager.cancelTask(item.id)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
};
