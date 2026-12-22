/**
 * @file CompressionPlugin.js
 * @description Plugin wrapper for the existing Compression Studio tool.
 * Wraps existing compression queue & WebCodecs engine without touching any internal code.
 */

(function () {
  'use strict';

  class CompressionStudioPlugin {
    constructor() {
      this.id = 'compression';
      this.name = 'Compression Studio';
      this.icon = '⚡';
      this._container = null;
    }

    init() {
      console.log('[CompressionPlugin] Initialized Compression Studio Wrapper.');
    }

    render(parentContainer) {
      const compView = document.getElementById('compressionStudioView');
      const resView = document.getElementById('resolutionStudioView');
      if (compView) compView.style.display = 'flex';
      if (resView) resView.style.display = 'none';
    }

    onShow() {
      const compView = document.getElementById('compressionStudioView');
      if (compView) compView.style.display = 'flex';
    }

    onHide() {
      const compView = document.getElementById('compressionStudioView');
      if (compView) compView.style.display = 'none';
    }

    /**
     * Receive a Blob directly from another studio (e.g. Resolution Studio)
     * Passes directly into existing queue without duplicate encoding.
     */
    receiveBlob(blob, fileName, meta = {}) {
      if (typeof window.addBlobToCompressionQueue === 'function') {
        window.addBlobToCompressionQueue(blob, fileName, meta);
      } else {
        console.warn('[CompressionPlugin] addBlobToCompressionQueue function not found on window.');
      }
    }
  }

  // Register with StudioManager if available
  if (window.StudioManager) {
    window.StudioManager.registerPlugin(new CompressionStudioPlugin());
  }
})();
