/**
 * @file ResolutionState.js
 * @description Encapsulated private state management for Resolution Studio.
 * No global variables (NO window.resQueue).
 */

(function () {
  'use strict';

  // Ensure ResolutionStudio namespace exists
  window.ResolutionStudio = window.ResolutionStudio || {};

  class PrivateResolutionState {
    constructor() {
      this._queue = [];
      this._globalSettings = {
        preset: '1080p',
        customW: 1920,
        customH: 1080,
        aspectRatio: 'keep', // keep, stretch, fit, fill, crop, letterbox
        trimMode: 'entire' // entire, custom
      };
      this._activeProcessingId = null;
    }

    get queue() {
      return this._queue;
    }

    get globalSettings() {
      return this._globalSettings;
    }

    setGlobalSettings(newSettings) {
      this._globalSettings = { ...this._globalSettings, ...newSettings };
    }

    addItem(item) {
      this._queue.push(item);
    }

    getItem(id) {
      return this._queue.find(i => i.id === id) || null;
    }

    removeItem(id) {
      const index = this._queue.findIndex(i => i.id === id);
      if (index !== -1) {
        const item = this._queue[index];
        if (item.processedUrl) URL.revokeObjectURL(item.processedUrl);
        if (item.origUrl) URL.revokeObjectURL(item.origUrl);
        this._queue.splice(index, 1);
      }
    }

    clearQueue() {
      this._queue.forEach(item => {
        if (item.processedUrl) URL.revokeObjectURL(item.processedUrl);
        if (item.origUrl) URL.revokeObjectURL(item.origUrl);
      });
      this._queue = [];
    }

    updateItem(id, updates) {
      const item = this.getItem(id);
      if (item) {
        Object.assign(item, updates);
      }
    }
  }

  window.ResolutionStudio.state = new PrivateResolutionState();
})();
