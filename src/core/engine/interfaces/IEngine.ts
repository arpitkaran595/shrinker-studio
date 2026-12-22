// Engine Interface Contracts
import { CompressionSettings, CompressionProgress, VideoMetadata } from '../../types';

export interface CompressionOptions {
  file: File;
  metadata: VideoMetadata;
  settings: CompressionSettings;
  onProgress: (progress: CompressionProgress) => void;
  onLog?: (message: string) => void;
}

export interface CompressionResult {
  outputBlob: Blob;
  outputFormat: string;
  outputFilesize: number;
  durationSeconds: number;
  engineUsed: 'webcodecs' | 'ffmpeg-wasm';
  logs: string[];
}

export interface IEngine {
  readonly engineType: 'webcodecs' | 'ffmpeg-wasm';

  /**
   * Checks if this engine can process the given file container & codec.
   */
  canProcess(metadata: VideoMetadata, settings: CompressionSettings): Promise<boolean>;

  /**
   * Executes local video compression.
   */
  compress(options: CompressionOptions): Promise<CompressionResult>;

  /**
   * Cancels ongoing compression task and releases workers/buffers.
   */
  cancel(): Promise<void>;
}
