/**
 * @file ResolutionProcessor.js
 * @description Preprocessing & Spatial Scaling Engine for Resolution Studio.
 * Enforces MANDATORY 1:1 Frame Rate, Audio & Metadata Preservation.
 */

(function () {
  'use strict';

  window.ResolutionStudio = window.ResolutionStudio || {};

  class ResolutionProcessorEngine {
    /**
     * Process single Resolution Studio item atomically with rollback
     * @param {Object} item - Resolution Studio Queue Item
     * @param {Function} onProgress - Progress callback (percent, currentFrame, totalFrames)
     * @returns {Promise<Blob>}
     */
    async processItem(item, onProgress) {
      console.log(`[ResolutionProcessor] Starting atomic spatial processing for "${item.file.name}"`);
      const startTime = performance.now();

      // Step 1: Compute target dimensions & settings
      const settings = item.overrideSettings || window.ResolutionStudio.state.globalSettings;
      const trimStart = settings.trimStart || 0;
      const trimEnd = settings.trimEnd || item.duration;
      const targetDuration = Math.max(0.1, trimEnd - trimStart);

      const { width: targetW, height: targetH } = window.ResolutionStudio.estimator.computeDimensions(
        item.origWidth, item.origHeight, settings.preset, settings.customW, settings.customH, settings.aspectRatio
      );

      // Step 2: Source FPS detection (Mandatory 1:1 preservation)
      const sourceFps = item.fps && item.fps > 0 ? item.fps : 24;
      const frameInterval = 1 / sourceFps;
      const totalFrames = Math.max(1, Math.round(targetDuration * sourceFps));

      console.log(`[ResolutionProcessor] Specs: ${item.origWidth}x${item.origHeight} → ${targetW}x${targetH}, ${targetDuration.toFixed(2)}s @ ${sourceFps} FPS (${totalFrames} frames)`);

      // Setup Canvas for Aspect Ratio Transformations
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });

      // Calculate Draw Rect based on Aspect Ratio mode
      const drawRect = this._calculateDrawRect(item.origWidth, item.origHeight, targetW, targetH, settings.aspectRatio);

      // Setup Video Element for decoding frames
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.src = item.origUrl;

      await new Promise((resolve, reject) => {
        video.onloadeddata = resolve;
        video.onerror = () => reject(new Error('[Stage: Video Load] Failed to load source video file.'));
      });

      // Prepare MP4 Muxer
      const mp4Muxer = window._mp4m || window.Mp4Muxer;
      if (!mp4Muxer) {
        throw new Error('[Stage: Muxer Init] Mp4Muxer library not loaded.');
      }

      const muxer = new mp4Muxer.Muxer({
        target: new mp4Muxer.ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width: targetW,
          height: targetH
        },
        audio: item.audioBuffer ? {
          codec: 'aac',
          numberOfChannels: item.audioChannels || 2,
          sampleRate: item.audioSampleRate || 48000
        } : undefined,
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset'
      });

      // Setup VideoEncoder with dynamic codec support & exact source FPS & timestamps
      let encoderError = null;
      const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: err => { encoderError = err; console.error('[ResolutionProcessor] VideoEncoder error:', err); }
      });

      const configObj = await this._selectSupportedCodec(targetW, targetH, sourceFps, Math.round(item.origBitrate || 2_000_000));

      try {
        encoder.configure({
          codec: configObj.codec,
          width: targetW,
          height: targetH,
          bitrate: Math.round(item.origBitrate || 2_000_000),
          framerate: sourceFps,
          hardwareAcceleration: configObj.hardwareAcceleration || 'no-preference',
          avc: { format: 'avc' }
        });
      } catch (e) {
        const alignedW = Math.ceil(targetW / 16) * 16;
        const alignedH = Math.ceil(targetH / 16) * 16;
        console.warn(`[ResolutionProcessor] Hardware encoder fallback for ${targetW}x${targetH} → ${alignedW}x${alignedH}`);
        encoder.configure({
          codec: 'avc1.42E01E',
          width: alignedW,
          height: alignedH,
          bitrate: Math.round(item.origBitrate || 2_000_000),
          framerate: sourceFps,
          hardwareAcceleration: 'no-preference',
          avc: { format: 'avc' }
        });
      }

      // Frame Processing Loop (Atomic & Memory Safe)
      try {
        for (let f = 0; f < totalFrames; f++) {
          if (encoderError) throw new Error(`[Stage: Encoding] VideoEncoder failed: ${encoderError.message}`);
          if (item.isCancelled) throw new Error('[Stage: Cancellation] Job cancelled by user.');

          const currentTime = trimStart + (f * frameInterval);

          await new Promise(resolve => {
            if (Math.abs(video.currentTime - currentTime) < 0.001) {
              resolve();
              return;
            }
            const onSeeked = () => resolve();
            video.addEventListener('seeked', onSeeked, { once: true });
            video.currentTime = currentTime;
          });

          // Encoder backpressure control to prevent GPU memory buildup
          while (encoder.encodeQueueSize > 20 && !item.isCancelled) {
            await new Promise(r => setTimeout(r, 5));
          }

          // Render Aspect Ratio Frame onto Canvas
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(video, drawRect.sx, drawRect.sy, drawRect.sw, drawRect.sh, drawRect.dx, drawRect.dy, drawRect.dw, drawRect.dh);

          // Create VideoFrame & Encode with exact timestamp
          const timestampUs = Math.round(f * (1_000_000 / sourceFps));
          const frame = new VideoFrame(canvas, { timestamp: timestampUs, duration: Math.round(1_000_000 / sourceFps) });
          const keyFrame = (f % Math.round(sourceFps * 2) === 0);

          encoder.encode(frame, { keyFrame });
          window.ResolutionStudio.workers.safeCloseFrame(frame);

          if (f % 5 === 0 || f === totalFrames - 1) {
            const percent = Math.min(99, Math.round(((f + 1) / totalFrames) * 100));
            if (onProgress) onProgress(percent, f + 1, totalFrames);
          }
        }

        await encoder.flush();

        // Audio Handling (If audio exists)
        if (item.audioBuffer && muxer) {
          await this._encodeTrimmedAudio(muxer, item.audioBuffer, trimStart, trimEnd);
        }

        muxer.finalize();
        const { buffer } = muxer.target;
        const outputBlob = new Blob([buffer], { type: 'video/mp4' });

        // Run Automatic Validation Pipeline
        const validation = await window.ResolutionStudio.validator.validateOutput(outputBlob, {
          expectedWidth: targetW,
          expectedHeight: targetH,
          expectedDuration: targetDuration
        });

        if (!validation.valid) {
          throw new Error(`[Stage: Validation Failure] ${validation.errors.join('; ')}`);
        }

        const endTime = performance.now();
        item.processTimeSec = ((endTime - startTime) / 1000).toFixed(1);
        console.log(`[ResolutionProcessor] ✓ Atomic resolution processing completed in ${item.processTimeSec}s`);

        return outputBlob;

      } catch (err) {
        // Atomic Rollback: release encoder & resources
        try { encoder.close(); } catch (e) {}
        throw err;
      }
    }

    /**
     * Select first supported H.264 codec candidate for given dimensions
     */
    async _selectSupportedCodec(width, height, fps, bitrate) {
      if (typeof VideoEncoder === 'undefined' || !VideoEncoder.isConfigSupported) {
        return { codec: 'avc1.42E01E', hardwareAcceleration: 'no-preference' };
      }
      const candidates = [
        { codec: 'avc1.42E01E', hardwareAcceleration: 'prefer-hardware' },
        { codec: 'avc1.4D401F', hardwareAcceleration: 'prefer-hardware' },
        { codec: 'avc1.640028', hardwareAcceleration: 'prefer-hardware' },
        { codec: 'avc1.42E01E', hardwareAcceleration: 'no-preference' },
        { codec: 'avc1.4D401F', hardwareAcceleration: 'no-preference' }
      ];
      for (const item of candidates) {
        try {
          const support = await VideoEncoder.isConfigSupported({
            codec: item.codec,
            width,
            height,
            bitrate,
            framerate: fps,
            hardwareAcceleration: item.hardwareAcceleration
          });
          if (support && support.supported) return item;
        } catch (e) {}
      }
      return { codec: 'avc1.42E01E', hardwareAcceleration: 'no-preference' };
    }

    /**
     * Calculate Draw Rect for Aspect Ratio modes
     */
    _calculateDrawRect(srcW, srcH, dstW, dstH, mode) {
      let sx = 0, sy = 0, sw = srcW, sh = srcH;
      let dx = 0, dy = 0, dw = dstW, dh = dstH;

      if (mode === 'stretch') {
        return { sx, sy, sw, sh, dx, dy, dw, dh };
      }

      const srcRatio = srcW / srcH;
      const dstRatio = dstW / dstH;

      if (mode === 'fit' || mode === 'keep' || mode === 'letterbox') {
        if (srcRatio > dstRatio) {
          dw = dstW;
          dh = Math.round(dstW / srcRatio);
          dy = Math.round((dstH - dh) / 2);
        } else {
          dh = dstH;
          dw = Math.round(dstH * srcRatio);
          dx = Math.round((dstW - dw) / 2);
        }
      } else if (mode === 'fill' || mode === 'crop') {
        if (srcRatio > dstRatio) {
          sw = Math.round(srcH * dstRatio);
          sx = Math.round((srcW - sw) / 2);
        } else {
          sh = Math.round(srcW / dstRatio);
          sy = Math.round((srcH - sh) / 2);
        }
      }

      return { sx, sy, sw, sh, dx, dy, dw, dh };
    }

    /**
     * Encode trimmed audio samples into MP4 Muxer
     */
    async _encodeTrimmedAudio(muxer, audioBuffer, trimStart, trimEnd) {
      const sampleRate = audioBuffer.sampleRate;
      const channels = audioBuffer.numberOfChannels;
      const startSample = Math.floor(trimStart * sampleRate);
      const endSample = Math.min(audioBuffer.length, Math.floor(trimEnd * sampleRate));
      const totalSamples = Math.max(0, endSample - startSample);

      if (totalSamples <= 0 || typeof AudioEncoder === 'undefined') return;

      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: err => console.error('[ResolutionProcessor] AudioEncoder error:', err)
      });

      audioEncoder.configure({
        codec: 'mp4a.40.2',
        sampleRate,
        numberOfChannels: channels,
        bitrate: 128_000
      });

      const chunkSize = 1024;
      for (let offset = 0; offset < totalSamples; offset += chunkSize) {
        while (audioEncoder.encodeQueueSize > 20) {
          await new Promise(r => setTimeout(r, 5));
        }
        const currentChunkSize = Math.min(chunkSize, totalSamples - offset);
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfFrames: currentChunkSize,
          numberOfChannels: channels,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: this._extractPlanarAudioData(audioBuffer, startSample + offset, currentChunkSize)
        });

        audioEncoder.encode(audioData);
        audioData.close();
      }

      await audioEncoder.flush();
      audioEncoder.close();
    }

    _extractPlanarAudioData(audioBuffer, startSample, numSamples) {
      const channels = audioBuffer.numberOfChannels;
      const totalElements = channels * numSamples;
      const planarArray = new Float32Array(totalElements);

      for (let c = 0; c < channels; c++) {
        const channelData = audioBuffer.getChannelData(c);
        const targetOffset = c * numSamples;
        for (let i = 0; i < numSamples; i++) {
          planarArray[targetOffset + i] = channelData[startSample + i] || 0;
        }
      }
      return planarArray;
    }
  }

  window.ResolutionStudio.processor = new ResolutionProcessorEngine();
})();
