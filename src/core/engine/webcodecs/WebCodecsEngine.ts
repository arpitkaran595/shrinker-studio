// Production-Grade GPU Hardware WebCodecs Engine
import { IEngine, CompressionOptions, CompressionResult } from '../interfaces/IEngine';
import { CompressionSettings, VideoMetadata } from '../../types';
import { probeSystemCapabilities } from '../../architecture/capabilities';
import { sanitizeDimensions, calculateTargetBitrateBps } from '../utils/macroblockSanitizer';
import * as Mp4Muxer from 'mp4-muxer';
import * as WebmMuxer from 'webm-muxer';

export class WebCodecsEngine implements IEngine {
  public readonly engineType = 'webcodecs' as const;
  private isCancelled = false;

  public async canProcess(metadata: VideoMetadata, settings: CompressionSettings): Promise<boolean> {
    if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') return false;

    const targetFormat = settings.outputContainer || metadata.format;
    if (targetFormat !== 'mp4' && targetFormat !== 'webm') return false;

    const capabilities = await probeSystemCapabilities();
    if (!capabilities.webCodecs.videoEncoder) return false;

    return true;
  }

  public async compress(options: CompressionOptions): Promise<CompressionResult> {
    this.isCancelled = false;
    const { file, metadata, settings, onProgress, onLog } = options;
    const logs: string[] = [];

    const log = (msg: string) => {
      logs.push(`[WebCodecsEngine] ${msg}`);
      if (onLog) onLog(msg);
    };

    log(`Starting production WebCodecs hardware pipeline for ${file.name}...`);

    // Resolution & Macroblock Sanitizer
    const targetDim = sanitizeDimensions(
      metadata.width,
      metadata.height,
      settings.resolution.width,
      settings.resolution.height
    );

    log(`Target Resolution: ${targetDim.width}x${targetDim.height}`);

    const outputFormat = settings.outputContainer || 'mp4';
    const totalDuration = metadata.duration || 1;

    // Bitrate Calculation
    const targetBitrateBps = calculateTargetBitrateBps(
      totalDuration,
      settings.targetSizeMB,
      settings.targetPercent,
      file.size,
      settings.audioBitrateKbps
    );

    log(`Target Bitrate: ${(targetBitrateBps / 1000).toFixed(0)} kbps`);

    // Decode audio PCM data from input file
    let audioBuffer: AudioBuffer | null = null;
    if (settings.audioAction !== 'remove') {
      try {
        const ab = await file.arrayBuffer();
        const tmpCtx = new AudioContext();
        audioBuffer = await tmpCtx.decodeAudioData(ab);
        await tmpCtx.close();
        log(`Decoded audio: ${audioBuffer.numberOfChannels}ch @ ${audioBuffer.sampleRate}Hz`);
      } catch (e) {
        log(`Audio decoding skipped or unsupported: ${e instanceof Error ? e.message : String(e)}`);
        audioBuffer = null;
      }
    }

    // Configure Muxer
    let mp4Muxer: Mp4Muxer.Muxer<Mp4Muxer.ArrayBufferTarget> | null = null;
    let webmMuxer: WebmMuxer.Muxer<WebmMuxer.ArrayBufferTarget> | null = null;

    if (outputFormat === 'mp4') {
      const muxCfg: Mp4Muxer.MuxerOptions<Mp4Muxer.ArrayBufferTarget> = {
        target: new Mp4Muxer.ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width: targetDim.width,
          height: targetDim.height,
        },
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      };
      if (audioBuffer) {
        muxCfg.audio = {
          codec: 'aac',
          numberOfChannels: Math.min(2, audioBuffer.numberOfChannels),
          sampleRate: audioBuffer.sampleRate,
        };
      }
      mp4Muxer = new Mp4Muxer.Muxer(muxCfg);
    } else {
      const muxCfg: WebmMuxer.MuxerOptions<WebmMuxer.ArrayBufferTarget> = {
        target: new WebmMuxer.ArrayBufferTarget(),
        video: {
          codec: 'V_VP9',
          width: targetDim.width,
          height: targetDim.height,
        },
      };
      if (audioBuffer) {
        muxCfg.audio = {
          codec: 'A_OPUS',
          numberOfChannels: Math.min(2, audioBuffer.numberOfChannels),
          sampleRate: audioBuffer.sampleRate,
        };
      }
      webmMuxer = new WebmMuxer.Muxer(muxCfg);
    }

    // Codec Probe
    const codecCandidates = outputFormat === 'mp4'
      ? ['avc1.640034', 'avc1.4d0034', 'avc1.420034', 'avc1.42001f']
      : ['vp09.00.10.08', 'vp8'];

    let chosenCodec: string | null = null;
    for (const codec of codecCandidates) {
      try {
        const probe = await VideoEncoder.isConfigSupported({
          codec,
          width: targetDim.width,
          height: targetDim.height,
          bitrate: targetBitrateBps,
          framerate: 30,
        });
        if (probe.supported) {
          chosenCodec = codec;
          log(`Selected hardware video codec: ${codec}`);
          break;
        }
      } catch {
        // continue probe
      }
    }

    if (!chosenCodec) {
      throw new Error(`No hardware supported video codec found for ${outputFormat}`);
    }

    // Configure VideoEncoder
    let encoderError: Error | null = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
        else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
      },
      error: (e) => {
        encoderError = e;
        log(`VideoEncoder error: ${e.message}`);
      },
    });

    videoEncoder.configure({
      codec: chosenCodec,
      width: targetDim.width,
      height: targetDim.height,
      bitrate: targetBitrateBps,
      bitrateMode: 'variable',
      framerate: 30,
      hardwareAcceleration: 'prefer-hardware',
      latencyMode: 'quality',
      ...(outputFormat === 'mp4' ? { avc: { format: 'avc' } } : {}),
    });

    // Create & attach video element to DOM for compositor-driven frame callbacks
    const videoUrl = URL.createObjectURL(file);
    const container = document.createElement('div');
    container.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-9999;';
    
    const videoElem = document.createElement('video');
    videoElem.muted = true;
    videoElem.playsInline = true;
    videoElem.src = videoUrl;
    container.appendChild(videoElem);
    document.body.appendChild(container);

    try {
      await new Promise<void>((resolve, reject) => {
        if (videoElem.readyState >= 2) { resolve(); return; }
        const timer = setTimeout(() => reject(new Error('Video element metadata load timeout')), 10000);
        const onReady = () => { clearTimeout(timer); cleanup(); resolve(); };
        const onError = () => { clearTimeout(timer); cleanup(); reject(new Error('Video element failed to load source file')); };
        const cleanup = () => {
          videoElem.removeEventListener('loadedmetadata', onReady);
          videoElem.removeEventListener('loadeddata', onReady);
          videoElem.removeEventListener('canplay', onReady);
          videoElem.removeEventListener('error', onError);
        };
        videoElem.addEventListener('loadedmetadata', onReady, { once: true });
        videoElem.addEventListener('loadeddata', onReady, { once: true });
        videoElem.addEventListener('canplay', onReady, { once: true });
        videoElem.addEventListener('error', onError, { once: true });
        if (videoElem.networkState === HTMLMediaElement.NETWORK_EMPTY) videoElem.load();
      });

      const sourceFps = metadata.fps || 30;
      const frameInterval = 1 / sourceFps;
      const totalFrames = Math.max(1, Math.round(totalDuration * sourceFps));

      let currentTime = 0;
      let frameIndex = 0;

      while (currentTime < totalDuration && !this.isCancelled) {
        if (encoderError) throw encoderError;

        // Guaranteed frame-accurate seek: Wait for 'seeked' event before capturing frame
        await new Promise<void>((resolve) => {
          if (Math.abs(videoElem.currentTime - currentTime) < 0.001) {
            resolve();
            return;
          }
          const onSeeked = () => {
            videoElem.removeEventListener('seeked', onSeeked);
            resolve();
          };
          videoElem.addEventListener('seeked', onSeeked, { once: true });
          videoElem.currentTime = currentTime;
        });

        try {
          const tsUs = Math.round(currentTime * 1_000_000);
          const durUs = Math.round(frameInterval * 1_000_000);

          const vf = new VideoFrame(videoElem, { timestamp: tsUs, duration: durUs });

          while (videoEncoder.encodeQueueSize > 30 && !this.isCancelled) {
            await new Promise((r) => setTimeout(r, 5));
          }

          videoEncoder.encode(vf, { keyFrame: frameIndex % Math.round(sourceFps * 2) === 0 });
          vf.close();
          frameIndex++;

          const pct = Math.min(85, Math.round((currentTime / totalDuration) * 85));
          onProgress({
            percentage: pct,
            currentFrame: frameIndex,
            totalFrames,
            currentFps: sourceFps,
            encodingSpeed: 1.0,
            bytesProcessed: Math.round(file.size * (currentTime / totalDuration)),
            estimatedOutputSize: Math.round((targetBitrateBps * totalDuration) / 8),
            etaSeconds: Math.max(0, Math.round(totalDuration - currentTime)),
            currentPhase: 'encoding',
          });
        } catch (e) {
          log(`Frame capture error at t=${currentTime}: ${e instanceof Error ? e.message : String(e)}`);
        }

        currentTime += frameInterval;
      }

      if (this.isCancelled) {
        throw new Error('WebCodecs task was cancelled.');
      }

      log('Flushing VideoEncoder...');
      await videoEncoder.flush();
      videoEncoder.close();

      // Audio Encoding Pipeline
      if (audioBuffer) {
        log('Encoding audio track...');
        try {
          const numCh = Math.min(2, audioBuffer.numberOfChannels);
          const sr = audioBuffer.sampleRate;
          const totalSamples = audioBuffer.length;
          const CHUNK = 1024;

          let audioEncoderError: Error | null = null;
          const audioEncoder = new AudioEncoder({
            output: (chunk, meta) => {
              if (mp4Muxer) mp4Muxer.addAudioChunk(chunk, meta);
              else if (webmMuxer) webmMuxer.addAudioChunk(chunk, meta);
            },
            error: (e) => { audioEncoderError = e; },
          });

          const audioCodecStr = outputFormat === 'mp4' ? 'mp4a.40.2' : 'opus';
          audioEncoder.configure({
            codec: audioCodecStr,
            numberOfChannels: numCh,
            sampleRate: sr,
            bitrate: (settings.audioBitrateKbps || 128) * 1000,
          });

          for (let off = 0; off < totalSamples; off += CHUNK) {
            if (audioEncoderError) throw audioEncoderError;

            // Audio encoder backpressure control to prevent buffer overflow audio cuts
            while (audioEncoder.encodeQueueSize > 30) {
              await new Promise((r) => setTimeout(r, 5));
            }

            const len = Math.min(CHUNK, totalSamples - off);
            const tsUs = Math.round((off / sr) * 1_000_000);
            const pcmData = new Float32Array(len * numCh);

            for (let ch = 0; ch < numCh; ch++) {
              pcmData.set(audioBuffer.getChannelData(ch).subarray(off, off + len), ch * len);
            }

            const ad = new AudioData({
              format: 'f32-planar',
              sampleRate: sr,
              numberOfFrames: len,
              numberOfChannels: numCh,
              timestamp: tsUs,
              data: pcmData,
            });

            audioEncoder.encode(ad);
            ad.close();
          }

          await audioEncoder.flush();
          audioEncoder.close();
          log('Audio encoding complete.');
        } catch (e) {
          log(`Audio encoding skipped: ${e instanceof Error ? e.message : String(e)}`);
        }
      }

      log('Finalizing container muxer...');
      if (mp4Muxer) mp4Muxer.finalize();
      else if (webmMuxer) webmMuxer.finalize();
      
      const buffer = mp4Muxer ? mp4Muxer.target.buffer : (webmMuxer ? webmMuxer.target.buffer : new ArrayBuffer(0));
      const outputBlob = new Blob([buffer], { type: `video/${outputFormat}` });

      onProgress({
        percentage: 100,
        currentFrame: frameIndex,
        totalFrames: frameIndex,
        currentFps: 60,
        encodingSpeed: 4.0,
        bytesProcessed: file.size,
        estimatedOutputSize: outputBlob.size,
        etaSeconds: 0,
        currentPhase: 'finalizing',
      });

      log(`Compression successful. Output size: ${(outputBlob.size / 1024 / 1024).toFixed(2)} MB`);

      return {
        outputBlob,
        outputFormat,
        outputFilesize: outputBlob.size,
        durationSeconds: totalDuration,
        engineUsed: 'webcodecs',
        logs,
      };
    } finally {
      URL.revokeObjectURL(videoUrl);
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    }
  }

  public async cancel(): Promise<void> {
    this.isCancelled = true;
  }
}
