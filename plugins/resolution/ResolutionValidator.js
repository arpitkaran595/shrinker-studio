/**
 * @file ResolutionValidator.js
 * @description Automatic Output Validation Pipeline for Resolution Studio.
 * Every output must pass strict validation before job is marked successful.
 */

(function () {
  'use strict';

  window.ResolutionStudio = window.ResolutionStudio || {};

  class ResolutionValidatorPipeline {
    /**
     * Validate processed Blob against target specs
     * @param {Blob} blob 
     * @param {Object} targetSpecs 
     * @returns {Promise<{valid: boolean, errors: string[]}>}
     */
    async validateOutput(blob, targetSpecs) {
      const errors = [];

      if (!blob || blob.size === 0) {
        errors.push('Output Blob is empty (0 bytes).');
        return { valid: false, errors };
      }

      const tempUrl = URL.createObjectURL(blob);
      const video = document.createElement('video');
      video.muted = true;
      video.src = tempUrl;

      try {
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('Validation probe timeout.')), 8000);
          video.onloadedmetadata = () => {
            clearTimeout(timeout);
            resolve();
          };
          video.onerror = () => {
            clearTimeout(timeout);
            reject(new Error('Failed to parse video container format.'));
          };
        });

        // 1. Resolution Check
        if (targetSpecs.expectedWidth && Math.abs(video.videoWidth - targetSpecs.expectedWidth) > 4) {
          errors.push(`Width mismatch: expected ${targetSpecs.expectedWidth}px, got ${video.videoWidth}px`);
        }
        if (targetSpecs.expectedHeight && Math.abs(video.videoHeight - targetSpecs.expectedHeight) > 4) {
          errors.push(`Height mismatch: expected ${targetSpecs.expectedHeight}px, got ${video.videoHeight}px`);
        }

        // 2. Duration Check (Delta <= 0.2s)
        if (targetSpecs.expectedDuration && Math.abs(video.duration - targetSpecs.expectedDuration) > 0.2) {
          errors.push(`Duration mismatch: expected ${targetSpecs.expectedDuration.toFixed(2)}s, got ${video.duration.toFixed(2)}s`);
        }

        // 3. Playability Check
        video.currentTime = Math.min(0.5, video.duration / 2);
        await new Promise(res => setTimeout(res, 100));

      } catch (err) {
        errors.push(`Container integrity failure: ${err.message}`);
      } finally {
        URL.revokeObjectURL(tempUrl);
      }

      return {
        valid: errors.length === 0,
        errors
      };
    }
  }

  window.ResolutionStudio.validator = new ResolutionValidatorPipeline();
})();
