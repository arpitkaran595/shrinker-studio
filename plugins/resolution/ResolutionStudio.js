/**
 * @file ResolutionStudio.js
 * @description Master Resolution Studio Plugin Entry Point & Plugin Lifecycle API Contract.
 * Implements standard Studio Plugin Interface: init(), destroy(), render(), process(), clear(), transfer(), export(), validate().
 */

(function () {
  'use strict';

  window.ResolutionStudio = window.ResolutionStudio || {};

  class ResolutionStudioPlugin {
    constructor() {
      this.id = 'resolution';
      this.name = 'Resolution Studio';
      this.icon = '📐';
      this._container = null;
    }

    init(container) {
      this._container = container;
      console.log('[ResolutionStudio] Plugin initialized successfully.');
    }

    destroy() {
      if (window.ResolutionStudio.state) {
        window.ResolutionStudio.state.clearQueue();
      }
      console.log('[ResolutionStudio] Plugin destroyed & resources released.');
    }

    render(parentContainer) {
      if (window.ResolutionStudio.ui) {
        window.ResolutionStudio.ui.render(parentContainer || this._container);
      }
    }

    onShow() {
      const compView = document.getElementById('compressionStudioView');
      const resView = document.getElementById('resolutionStudioView');
      if (compView) compView.style.display = 'none';
      if (resView) resView.style.display = 'flex';
      this.render();
    }

    onHide() {
      const resView = document.getElementById('resolutionStudioView');
      if (resView) resView.style.display = 'none';
    }

    process(itemId) {
      if (itemId) {
        return window.ResolutionStudio.ui.processSingleItem(itemId);
      }
      return window.ResolutionStudio.ui.processAllQueue();
    }

    clear() {
      window.ResolutionStudio.state.clearQueue();
      window.ResolutionStudio.ui.refreshQueueUI();
    }

    transfer(itemId, targetStudioId = 'compression') {
      const item = window.ResolutionStudio.state.getItem(itemId);
      if (item) {
        window.ResolutionStudio.transfer.sendToCompression(item);
      }
    }

    export(itemId) {
      const item = window.ResolutionStudio.state.getItem(itemId);
      if (item) {
        window.ResolutionStudio.transfer.exportWithoutCompression(item);
      }
    }

    async validate(blob, targetSpecs) {
      return window.ResolutionStudio.validator.validateOutput(blob, targetSpecs);
    }
  }

  window.ResolutionStudio.plugin = new ResolutionStudioPlugin();

  // Register with StudioManager
  if (window.StudioManager) {
    window.StudioManager.registerPlugin(window.ResolutionStudio.plugin);
  }
})();
