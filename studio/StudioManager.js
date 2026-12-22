/**
 * @file StudioManager.js
 * @description Master Studio Manager and Plugin Registry for Shrinker Studio Architecture.
 * Exposes ONLY window.StudioManager namespace.
 */

(function () {
  'use strict';

  class MasterStudioManager {
    constructor() {
      this._plugins = new Map();
      this._activePluginId = null;
      this._listeners = new Map();
      this._blobRegistry = new Map();
      this._container = null;
      this._navContainer = null;
    }

    /**
     * Initialize Studio Manager and render master shell navigation
     * @param {Object} options
     * @param {HTMLElement} options.container - Workspace container
     * @param {HTMLElement} options.navContainer - Header navigation container
     */
    init({ container, navContainer }) {
      this._container = container;
      this._navContainer = navContainer;
      console.log('[StudioManager] Initialized master plugin system.');
    }

    /**
     * Register a new Studio Plugin
     * @param {Object} plugin - Plugin instance implementing Studio Plugin Interface
     */
    registerPlugin(plugin) {
      if (!plugin || !plugin.id || !plugin.name) {
        throw new Error('[StudioManager] Invalid plugin registration. Requires id and name.');
      }

      this._plugins.set(plugin.id, plugin);
      console.log(`[StudioManager] Registered Studio Plugin: "${plugin.name}" (${plugin.id})`);

      // Re-render navigation tabs if nav container is attached
      this.renderNavTabs();
    }

    /**
     * Switch active studio cleanly without reloading browser or destroying state
     * @param {string} pluginId - Id of target plugin
     */
    async switchStudio(pluginId) {
      if (!this._plugins.has(pluginId)) {
        console.error(`[StudioManager] Plugin "${pluginId}" not found in registry.`);
        return;
      }

      if (this._activePluginId === pluginId) return;

      const previousPlugin = this._plugins.get(this._activePluginId);
      const nextPlugin = this._plugins.get(pluginId);

      console.log(`[StudioManager] Switching Studio: ${this._activePluginId || 'none'} → ${pluginId}`);

      // Hide / unmount UI container of previous plugin if needed
      if (previousPlugin && typeof previousPlugin.onHide === 'function') {
        previousPlugin.onHide();
      }

      this._activePluginId = pluginId;

      // Render/show target plugin
      if (nextPlugin && typeof nextPlugin.render === 'function') {
        nextPlugin.render(this._container);
      }

      if (nextPlugin && typeof nextPlugin.onShow === 'function') {
        nextPlugin.onShow();
      }

      this.renderNavTabs();
      this.emit('studioSwitched', { pluginId });
    }

    /**
     * Render studio switcher tabs in header
     */
    renderNavTabs() {
      if (!this._navContainer) return;

      let html = `<div class="studio-nav-tabs" style="display:flex; gap:6px;">`;
      this._plugins.forEach((plugin, id) => {
        const isActive = id === this._activePluginId;
        const icon = plugin.icon || '⚡';
        const activeClass = isActive ? 'btn-green' : '';
        html += `
          <button class="retro-btn btn-sm ${activeClass}" onclick="StudioManager.switchStudio('${id}')">
            [ ${icon} ${plugin.name.toUpperCase()} ]
          </button>
        `;
      });
      html += `</div>`;

      this._navContainer.innerHTML = html;
    }

    /**
     * Get plugin instance by id
     * @param {string} pluginId 
     * @returns {Object|null}
     */
    getPlugin(pluginId) {
      return this._plugins.get(pluginId) || null;
    }

    /**
     * Shared Blob Registry for Zero-Copy Blob Passing between Studios
     */
    registerBlob(blobId, blob, metadata = {}) {
      this._blobRegistry.set(blobId, { blob, metadata, timestamp: Date.now() });
      return blobId;
    }

    getBlob(blobId) {
      return this._blobRegistry.get(blobId) || null;
    }

    revokeBlob(blobId) {
      const entry = this._blobRegistry.get(blobId);
      if (entry && entry.blob) {
        this._blobRegistry.delete(blobId);
      }
    }

    /**
     * Simple Event Bus
     */
    on(event, handler) {
      if (!this._listeners.has(event)) this._listeners.set(event, new Set());
      this._listeners.get(event).add(handler);
    }

    off(event, handler) {
      if (this._listeners.has(event)) this._listeners.get(event).delete(handler);
    }

    emit(event, data) {
      if (this._listeners.has(event)) {
        this._listeners.get(event).forEach(handler => handler(data));
      }
    }
  }

  // Expose ONLY window.StudioManager
  window.StudioManager = new MasterStudioManager();
})();
