/**
 * @file ResolutionWorkers.js
 * @description Memory Safety & Browser Capability Detection Helpers for Resolution Studio.
 */

(function () {
  'use strict';

  window.ResolutionStudio = window.ResolutionStudio || {};

  class ResolutionWorkersEngine {
    constructor() {
      this.capabilities = this.detectCapabilities();
    }

    /**
     * Detect browser capabilities
     */
    detectCapabilities() {
      const hasWebCodecs = typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined' && typeof VideoFrame !== 'undefined';
      const hasOffscreenCanvas = typeof OffscreenCanvas !== 'undefined';
      const hasHardwareAccel = hasWebCodecs;

      return {
        webCodecs: hasWebCodecs,
        offscreenCanvas: hasOffscreenCanvas,
        hardwareAcceleration: hasHardwareAccel,
        sharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined'
      };
    }

    /**
     * Memory Safety: Safely close VideoFrame
     */
    safeCloseFrame(frame) {
      if (frame && typeof frame.close === 'function') {
        try { frame.close(); } catch (e) { /* silent */ }
      }
    }

    /**
     * Memory Safety: Safely close ImageBitmap
     */
    safeCloseBitmap(bitmap) {
      if (bitmap && typeof bitmap.close === 'function') {
        try { bitmap.close(); } catch (e) { /* silent */ }
      }
    }
  }

  window.ResolutionStudio.workers = new ResolutionWorkersEngine();
})();
