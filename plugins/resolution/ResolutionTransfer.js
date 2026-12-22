/**
 * @file ResolutionTransfer.js
 * @description Transfer & Export Module for Resolution Studio.
 * Handles 'Send To Compression' (zero-copy blob transfer) and 'Export Without Compression' (standalone downloader).
 */

(function () {
  'use strict';

  window.ResolutionStudio = window.ResolutionStudio || {};

  class ResolutionTransferEngine {
    /**
     * Send processed Blob directly into Compression Studio Queue
     * @param {Object} item - Resolution Studio item
     */
    sendToCompression(item) {
      const blob = item.processedBlob || item.file;
      if (!blob) {
        alert('No processed or original video available to send.');
        return;
      }

      const fileName = `[ResStudio]_${item.file.name.replace(/\.[^/.]+$/, '')}.mp4`;
      console.log(`[ResolutionTransfer] Sending Blob directly to Compression Studio: ${fileName} (${(blob.size / 1024 / 1024).toFixed(2)} MB)`);

      const compressionPlugin = window.StudioManager.getPlugin('compression');
      if (compressionPlugin && typeof compressionPlugin.receiveBlob === 'function') {
        compressionPlugin.receiveBlob(blob, fileName, {
          origWidth: item.targetWidth || item.origWidth,
          origHeight: item.targetHeight || item.origHeight,
          duration: item.targetDuration || item.duration,
          fps: item.fps || 30
        });

        // Switch to Compression Studio cleanly
        window.StudioManager.switchStudio('compression');
      } else {
        alert('Compression Studio plugin is not registered or unavailable.');
      }
    }

    /**
     * Export standalone processed Blob without compression
     * @param {Object} item - Resolution Studio item
     */
    exportWithoutCompression(item) {
      const blob = item.processedBlob || item.file;
      if (!blob) {
        alert('No video available to export.');
        return;
      }

      const fileName = `[ResStudio]_${item.file.name.replace(/\.[^/.]+$/, '')}.mp4`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      console.log(`[ResolutionTransfer] Exported standalone file: ${fileName}`);
    }
  }

  window.ResolutionStudio.transfer = new ResolutionTransferEngine();
})();
