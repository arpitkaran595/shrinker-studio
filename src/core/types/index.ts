// Shrinker Core Type Definitions

export type ProcessingEngineType = 'webcodecs' | 'ffmpeg-wasm' | 'hybrid-auto';

export type VideoContainerFormat = 
  | 'mp4' | 'mov' | 'mkv' | 'avi' | 'webm' 
  | 'flv' | 'wmv' | '3gp' | 'ogv' | 'gif' 
  | 'mpeg' | 'mts' | 'm2ts' | 'ts';

export type VideoCodecType = 
  | 'h264' | 'h265' | 'av1' | 'vp8' | 'vp9' 
  | 'prores' | 'dnxhd' | 'mpeg2' | 'mpeg4' | 'theora' | 'unknown';

export type AudioCodecType = 'aac' | 'mp3' | 'opus' | 'vorbis' | 'flac' | 'pcm' | 'none';

export type CompressionMode = 
  | 'target-size'       // Target file size (e.g. 25MB)
  | 'target-percent'    // Target percentage (e.g. 50% smaller)
  | 'constant-quality'  // CRF / Quantizer based
  | 'balanced'          // Recommended balanced mode
  | 'max-compression'   // Maximum ratio
  | 'fast-compression'  // Fast encoding preset
  | 'custom';           // Full custom control

export interface SystemCapabilities {
  webCodecs: {
    videoDecoder: boolean;
    videoEncoder: boolean;
    audioDecoder: boolean;
    audioEncoder: boolean;
    supportedEncoders: Record<string, boolean>; // e.g. 'avc1.42E01E', 'hev1.1.6.L93.B0', 'vp09.00.10.08', 'av01.0.04M.08'
  };
  hardwareAcceleration: boolean;
  sharedArrayBuffer: boolean;
  webAssemblyMultiThreading: boolean;
  offscreenCanvas: boolean;
  maxThreads: number;
  memoryEstimateMB?: number;
}

export interface VideoMetadata {
  filename: string;
  filesize: number; // bytes
  format: VideoContainerFormat;
  videoCodec: VideoCodecType;
  audioCodec: AudioCodecType;
  duration: number; // seconds
  width: number;
  height: number;
  fps: number;
  bitrate: number; // bps
  hasAudio: boolean;
  aspectRatio: string;
  rotation?: number;
  colorSpace?: string;
  thumbnailUrl?: string;
}

export interface CompressionSettings {
  mode: CompressionMode;
  targetSizeMB?: number;
  targetPercent?: number; // 1-99
  crf?: number; // 0-51
  preset?: 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast' | 'medium' | 'slow' | 'slower' | 'veryslow';
  
  // Video Custom Controls
  outputContainer: VideoContainerFormat;
  videoCodec: VideoCodecType;
  resolution: {
    width: number;
    height: number;
    maintainAspectRatio: boolean;
  };
  fps: number; // 0 for original
  videoBitrateKbps?: number;
  
  // Audio Custom Controls
  audioAction: 'keep' | 'convert' | 'remove';
  audioCodec: AudioCodecType;
  audioBitrateKbps: number;
  
  // Advanced Engine Routing
  preferredEngine: ProcessingEngineType;
}

export type TaskStatus = 
  | 'idle' 
  | 'analyzing' 
  | 'queued' 
  | 'processing' 
  | 'paused' 
  | 'completed' 
  | 'error' 
  | 'cancelled';

export interface CompressionProgress {
  percentage: number;
  currentFrame: number;
  totalFrames: number;
  currentFps: number;
  encodingSpeed: number; // e.g. 2.4x
  bytesProcessed: number;
  estimatedOutputSize: number;
  etaSeconds: number;
  currentPhase: 'demuxing' | 'decoding' | 'encoding' | 'muxing' | 'finalizing';
}

export interface QueueItem {
  id: string;
  file: File;
  metadata: VideoMetadata | null;
  settings: CompressionSettings;
  status: TaskStatus;
  progress: CompressionProgress;
  engineUsed?: ProcessingEngineType;
  outputBlob?: Blob;
  outputUrl?: string;
  outputFilesize?: number;
  outputDuration?: number;
  compressionRatio?: number; // percentage saved
  errorDetails?: {
    reason: string;
    recoveryAction: string;
    logs: string[];
  };
  addedAt: number;
  startedAt?: number;
  completedAt?: number;
}

export interface CompressionPreset {
  id: string;
  name: string;
  description: string;
  category: 'social' | 'web' | 'email' | 'archival' | 'custom';
  settings: CompressionSettings;
}
