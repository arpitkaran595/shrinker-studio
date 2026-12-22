/**
 * @file ResolutionEstimator.js
 * @description Real-time live output estimation engine for Resolution Studio.
 */

(function () {
  'use strict';

  window.ResolutionStudio = window.ResolutionStudio || {};

  class ResolutionEstimatorEngine {
    /**
     * Compute target dimensions based on preset and aspect ratio mode
     */
    computeDimensions(origW, origH, preset, customW, customH, aspectMode) {
      let targetW = origW;
      let targetH = origH;

      if (preset === '1080p') { targetW = 1920; targetH = 1080; }
      else if (preset === '720p') { targetW = 1280; targetH = 720; }
      else if (preset === '360p') { targetW = 640; targetH = 360; }
      else if (preset === 'thumbnail') { targetW = 248; targetH = 440; }
      else if (preset === 'custom') { targetW = customW || origW; targetH = customH || origH; }

      // Validate even numbers
      targetW = Math.max(2, Math.round(targetW / 2) * 2);
      targetH = Math.max(2, Math.round(targetH / 2) * 2);

      if (aspectMode === 'keep') {
        const ratio = origW / origH;
        if (targetW / targetH > ratio) {
          targetW = Math.round(targetH * ratio / 2) * 2;
        } else {
          targetH = Math.round(targetW / ratio / 2) * 2;
        }
      }

      return { width: targetW, height: targetH };
    }

    /**
     * Estimate file size, bitrate, processing time & memory usage
     */
    estimateOutput(origMeta, settings) {
      const origW = origMeta.width || 1920;
      const origH = origMeta.height || 1080;
      const origDuration = origMeta.duration || 30;
      const origSize = origMeta.fileSize || 50 * 1024 * 1024;
      const origFps = origMeta.fps || 24;

      const trimStart = settings.trimStart || 0;
      const trimEnd = settings.trimEnd || origDuration;
      const targetDuration = Math.max(0.1, trimEnd - trimStart);

      const { width: targetW, height: targetH } = this.computeDimensions(
        origW, origH, settings.preset, settings.customW, settings.customH, settings.aspectRatio
      );

      // Spatial pixel count ratio
      const origPixels = origW * origH;
      const targetPixels = targetW * targetH;
      const pixelRatio = targetPixels / Math.max(1, origPixels);

      // Duration ratio
      const durationRatio = targetDuration / Math.max(0.1, origDuration);

      // Estimated size (proportional spatial pixel scaling)
      const estimatedSize = Math.round(origSize * pixelRatio * durationRatio);
      const estimatedBitrate = Math.round((estimatedSize * 8) / targetDuration);

      // Estimated Processing Time (approx 14s baseline for 1080p 30s)
      const estTimeSec = Math.max(1.5, ((targetDuration / 30) * (targetPixels / (1920 * 1080)) * 14)).toFixed(1);

      // Memory & GPU Load Assessment
      const isHighRes = targetW >= 3840 || targetH >= 2160;
      const memoryUsage = isHighRes ? 'High (~450MB)' : targetW >= 1920 ? 'Medium (~180MB)' : 'Low (~65MB)';
      const gpuLoad = window.VideoEncoder ? 'Hardware Acceleration Enabled' : 'Software Fallback Processing';

      return {
        targetWidth: targetW,
        targetHeight: targetH,
        targetDuration,
        origDuration,
        estimatedSizeBytes: estimatedSize,
        estimatedSizeMB: (estimatedSize / (1024 * 1024)).toFixed(2),
        estimatedBitrateKbps: Math.round(estimatedBitrate / 1000),
        estimatedProcessingTimeSec: estTimeSec,
        memoryUsage,
        gpuLoad,
        fps: origFps
      };
    }
  }

  window.ResolutionStudio.estimator = new ResolutionEstimatorEngine();
})();
