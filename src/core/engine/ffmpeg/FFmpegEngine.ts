// Universal FFmpeg WASM Video Engine
import { IEngine, CompressionOptions, CompressionResult } from '../interfaces/IEngine';
import { CompressionSettings, VideoMetadata } from '../../types';
import { ffmpegLoader } from './FFmpegLoader';
import { fetchFile } from '@ffmpeg/util';
import { sanitizeDimensions, calculateTargetBitrateBps } from '../utils/macroblockSanitizer';

export class FFmpegEngine implements IEngine {
  public readonly engineType = 'ffmpeg-wasm' as const;
  private isCancelled = false;

  public async canProcess(_metadata: VideoMetadata, _settings: CompressionSettings): Promise<boolean> {
    // FFmpeg WASM is the universal fallback engine — can process any format/codec supported by FFmpeg binaries
    return true;
  }

  public async compress(options: CompressionOptions): Promise<CompressionResult> {
    this.isCancelled = false;
    const { file, metadata, settings, onProgress, onLog } = options;
    const logs: string[] = [];

    const log = (msg: string) => {
      logs.push(`[FFmpegEngine] ${msg}`);
      if (onLog) onLog(msg);
    };

    log(`Starting FFmpeg WASM transcode pipeline for ${file.name}...`);

    const ffmpeg = await ffmpegLoader.getFFmpegInstance((msg) => {
      logs.push(`[FFmpeg-Core] ${msg}`);
      if (onLog) onLog(msg);
    });

    if (this.isCancelled) {
      throw new Error('Task was cancelled before processing started.');
    }

    const inputExt = metadata.format || 'mp4';
    const inputFilename = `input_${Date.now()}.${inputExt}`;
    const outputExt = settings.outputContainer || 'mp4';
    const outputFilename = `output_${Date.now()}.${outputExt}`;

    try {
      log('Writing input file to Virtual Filesystem (MEMFS)...');
      const fileData = await fetchFile(file);
      await ffmpeg.writeFile(inputFilename, fileData);

      // Build FFmpeg command CLI flags
      const ffmpegArgs: string[] = ['-i', inputFilename];

      // Video Resolution & Macroblock Sanitizer
      const targetDim = sanitizeDimensions(
        metadata.width,
        metadata.height,
        settings.resolution.width,
        settings.resolution.height
      );

      if (targetDim.width !== metadata.width || targetDim.height !== metadata.height) {
        ffmpegArgs.push('-vf', `scale=${targetDim.width}:${targetDim.height}`);
        log(`Rescaling resolution: ${metadata.width}x${metadata.height} -> ${targetDim.width}x${targetDim.height}`);
      }

      // Frame Rate (FPS) control: Only apply -r if user explicitly requested FPS conversion
      if (settings.fps > 0 && settings.fps !== metadata.fps) {
        ffmpegArgs.push('-r', String(settings.fps));
        log(`Target Frame Rate override: ${settings.fps} fps`);
      }

      // Video Codec Mapping
      switch (settings.videoCodec) {
        case 'h264':
          ffmpegArgs.push('-c:v', 'libx264');
          break;
        case 'h265':
          ffmpegArgs.push('-c:v', 'libx265');
          break;
        case 'vp8':
          ffmpegArgs.push('-c:v', 'libvpx');
          break;
        case 'vp9':
          ffmpegArgs.push('-c:v', 'libvpx-vp9');
          break;
        case 'av1':
          ffmpegArgs.push('-c:v', 'libaom-av1');
          break;
        default:
          ffmpegArgs.push('-c:v', 'libx264');
          break;
      }

      // Compression Mode Controls
      if (settings.mode === 'target-size' || settings.mode === 'target-percent') {
        const targetBitrateBps = calculateTargetBitrateBps(
          metadata.duration,
          settings.targetSizeMB,
          settings.targetPercent,
          file.size,
          settings.audioBitrateKbps
        );
        const videoBitrateKbps = Math.round(targetBitrateBps / 1000);
        ffmpegArgs.push('-b:v', `${videoBitrateKbps}k`);
        log(`Target Bitrate set to ${videoBitrateKbps} kbps`);
      } else if (settings.mode === 'constant-quality' && settings.crf !== undefined) {
        ffmpegArgs.push('-crf', String(settings.crf));
        log(`CRF Quality set to ${settings.crf}`);
      } else if (settings.mode === 'balanced') {
        ffmpegArgs.push('-crf', '24');
        log('Balanced preset: CRF 24');
      } else if (settings.mode === 'max-compression') {
        ffmpegArgs.push('-crf', '28', '-preset', 'slow');
        log('Max Compression: CRF 28 slow');
      } else if (settings.mode === 'fast-compression') {
        ffmpegArgs.push('-preset', 'ultrafast');
        log('Fast Compression: ultrafast');
      }

      // Preset speed
      if (settings.preset && !ffmpegArgs.includes('-preset')) {
        ffmpegArgs.push('-preset', settings.preset);
      }

      // Audio Control Pipeline
      if (settings.audioAction === 'remove') {
        ffmpegArgs.push('-an');
        log('Audio track stripped');
      } else {
        switch (settings.audioCodec) {
          case 'aac':
            ffmpegArgs.push('-c:a', 'aac', '-b:a', `${settings.audioBitrateKbps}k`);
            break;
          case 'opus':
            ffmpegArgs.push('-c:a', 'libopus', '-b:a', `${settings.audioBitrateKbps}k`);
            break;
          case 'mp3':
            ffmpegArgs.push('-c:a', 'libmp3lame', '-b:a', `${settings.audioBitrateKbps}k`);
            break;
          default:
            ffmpegArgs.push('-c:a', 'aac', '-b:a', '128k');
            break;
        }
      }

      // Overwrite output file
      ffmpegArgs.push('-y', outputFilename);

      log(`Executing FFmpeg command: ffmpeg ${ffmpegArgs.join(' ')}`);

      // Progress Tracker Listener
      const totalDuration = metadata.duration || 1;
      const progressHandler = ({ progress, time }: { progress: number; time: number }) => {
        if (this.isCancelled) return;
        const currentSeconds = time / 1_000_000 || progress * totalDuration;
        const percent = Math.min(100, Math.max(0, Math.round(progress * 100)));

        onProgress({
          percentage: percent,
          currentFrame: Math.round(currentSeconds * (metadata.fps || 30)),
          totalFrames: Math.round(totalDuration * (metadata.fps || 30)),
          currentFps: 30,
          encodingSpeed: 1.2,
          bytesProcessed: Math.round(file.size * progress),
          estimatedOutputSize: Math.round(file.size * 0.5),
          etaSeconds: Math.round((totalDuration - currentSeconds) / 1.2),
          currentPhase: 'encoding',
        });
      };

      ffmpeg.on('progress', progressHandler);

      // Execute Transcode
      const exitCode = await ffmpeg.exec(ffmpegArgs);

      if (exitCode !== 0) {
        throw new Error(`FFmpeg process exited with error code ${exitCode}`);
      }

      log('Transcode complete. Reading output from Virtual Filesystem...');
      const data = (await ffmpeg.readFile(outputFilename)) as Uint8Array;
      const cleanArrayBuffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
      const outputBlob = new Blob([cleanArrayBuffer], { type: `video/${outputExt}` });

      // Clean up virtual files
      await ffmpeg.deleteFile(inputFilename);
      await ffmpeg.deleteFile(outputFilename);

      log(`Compression successfully completed. Output size: ${(outputBlob.size / 1024 / 1024).toFixed(2)} MB`);

      return {
        outputBlob,
        outputFormat: outputExt,
        outputFilesize: outputBlob.size,
        durationSeconds: metadata.duration,
        engineUsed: 'ffmpeg-wasm',
        logs,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      log(`Error in FFmpegEngine: ${msg}`);
      throw new Error(`FFmpeg Transcode Failed: ${msg}`);
    }
  }

  public async cancel(): Promise<void> {
    this.isCancelled = true;
    ffmpegLoader.terminate();
  }
}
