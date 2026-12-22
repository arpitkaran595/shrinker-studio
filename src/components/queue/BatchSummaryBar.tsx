import React from 'react';
import { QueueItem } from '../../core/types';
import { calculateBatchMetrics } from '../../core/queue/ProgressTracker';
import { ProgressBar } from '../common/ProgressBar';
import { Button } from '../common/Button';
import { Download, Trash2, Zap } from 'lucide-react';
import { queueManager } from '../../core/queue/QueueManager';
import { BatchExportManager } from '../../core/storage/exportManager';

export interface BatchSummaryBarProps {
  items: QueueItem[];
}

export const BatchSummaryBar: React.FC<BatchSummaryBarProps> = ({ items }) => {
  const metrics = calculateBatchMetrics(items);

  if (items.length === 0) return null;

  const totalOrigMB = (metrics.totalOriginalSizeBytes / 1024 / 1024).toFixed(2);
  const totalOutMB = (metrics.totalOutputSizeBytes / 1024 / 1024).toFixed(2);

  const handleDownloadAll = () => {
    BatchExportManager.exportAllCompleted(items);
  };

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-medium)',
        borderRadius: 'var(--radius-lg)',
        padding: '16px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 'var(--font-size-base)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Zap size={18} color="var(--accent-primary)" />
            Batch Queue Summary ({metrics.completedTasks} / {metrics.totalTasks} Completed)
          </div>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', marginTop: '2px' }}>
            Original Total: {totalOrigMB} MB • Compressed Total: {totalOutMB} MB • Saved: <strong>{metrics.overallCompressionRatio}%</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <Button size="sm" variant="ghost" onClick={() => queueManager.clearCompleted()} icon={<Trash2 size={14} />}>
            Clear Completed
          </Button>
          {metrics.completedTasks > 0 && (
            <Button size="sm" variant="success" onClick={handleDownloadAll} icon={<Download size={14} />}>
              Download All ({metrics.completedTasks})
            </Button>
          )}
        </div>
      </div>

      {metrics.processingTasks > 0 && (
        <ProgressBar percentage={metrics.overallPercentage} height={8} showText />
      )}
    </div>
  );
};
