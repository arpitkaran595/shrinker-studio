import React from 'react';
import { QueueItem } from '../../core/types';
import { QueueCard } from './QueueCard';
import { DropZone } from './DropZone';
import { BatchSummaryBar } from './BatchSummaryBar';

export interface QueueListProps {
  items: QueueItem[];
  onFilesSelected: (files: File[]) => void;
  onPreviewCompare: (item: QueueItem) => void;
}

export const QueueList: React.FC<QueueListProps> = ({ items, onFilesSelected, onPreviewCompare }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%', overflowY: 'auto' }}>
      <DropZone onFilesSelected={onFilesSelected} />

      {items.length > 0 && <BatchSummaryBar items={items} />}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {items.map((item) => (
          <QueueCard key={item.id} item={item} onPreviewCompare={onPreviewCompare} />
        ))}
      </div>
    </div>
  );
};
