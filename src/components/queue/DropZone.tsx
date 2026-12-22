import React, { useRef, useState } from 'react';
import { UploadCloud, Film } from 'lucide-react';
import { Button } from '../common/Button';

export interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
}

export const DropZone: React.FC<DropZoneProps> = ({ onFilesSelected }) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const videoFiles = Array.from(e.dataTransfer.files).filter((file) =>
        file.type.startsWith('video/') || /\.(mp4|mov|mkv|avi|webm|flv|wmv|3gp|ogv|gif|mpeg|mts|m2ts|ts)$/i.test(file.name)
      );
      if (videoFiles.length > 0) {
        onFilesSelected(videoFiles);
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(Array.from(e.target.files));
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="dropzone-animate"
      style={{
        border: `2px dashed ${isDragOver ? 'var(--accent-primary)' : 'var(--border-medium)'}`,
        backgroundColor: isDragOver ? 'var(--accent-primary-subtle)' : 'var(--bg-surface)',
        borderRadius: 'var(--radius-lg)',
        padding: '36px 24px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '14px',
        transition: 'all var(--transition-normal)',
        cursor: 'pointer',
      }}
      onClick={() => fileInputRef.current?.click()}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,.mp4,.mov,.mkv,.avi,.webm,.flv,.wmv,.3gp,.ogv,.gif,.mpeg,.mts,.m2ts,.ts"
        style={{ display: 'none' }}
        onChange={handleFileInputChange}
      />
      <div
        style={{
          width: '52px',
          height: '52px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--accent-primary)',
        }}
      >
        <UploadCloud size={28} />
      </div>
      <div>
        <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, marginBottom: '4px' }}>
          Drag & Drop Video Files Here
        </h3>
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>
          Supports MP4, MOV, MKV, AVI, WEBM, FLV, WMV, 3GP, OGV, GIF, MTS, MPEG & more
        </p>
      </div>

      <Button
        variant="primary"
        icon={<Film size={16} />}
        onClick={(e) => {
          e.stopPropagation();
          fileInputRef.current?.click();
        }}
      >
        Select Video Files
      </Button>
    </div>
  );
};
