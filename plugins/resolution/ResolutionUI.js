/**
 * @file ResolutionUI.js
 * @description 3-Column Bento Layout UI Renderer for Resolution Studio.
 * Enforces exact visual language (#F7F6F2, #2E5C90 slate blue accent, 24px-32px whitespace).
 */

(function () {
  'use strict';

  window.ResolutionStudio = window.ResolutionStudio || {};

  class ResolutionUIRenderer {
    constructor() {
      this._initialized = false;
    }

    /**
     * Render Resolution Studio 3-Column Workspace into parent container
     * @param {HTMLElement} parentContainer 
     */
    render(parentContainer) {
      if (!this._initialized) {
        this._buildDOM(parentContainer);
        this._initialized = true;
      }
      this.refreshQueueUI();
      this.updateEstimationPanel();
    }

    _buildDOM(parentContainer) {
      let resView = document.getElementById('resolutionStudioView');
      if (!resView) {
        resView = document.createElement('div');
        resView.id = 'resolutionStudioView';
        resView.className = 'desktop-body bento-grid';
        resView.style.display = 'none';

        resView.innerHTML = `
          <!-- COLUMN 1: Left Navigation & Presets Sidebar (240px) -->
          <aside class="bento-col sidebar-col">
            <section class="retro-card">
              <div class="retro-card-header">
                <span class="card-title">RESOLUTION PRESETS</span>
              </div>
              <div class="card-body" style="padding: 16px; gap: 8px;">
                <button id="resPreset_1080p" class="retro-tab active" onclick="ResolutionStudio.ui.selectPreset('1080p')">🖥️ Full HD 1080p</button>
                <button id="resPreset_720p" class="retro-tab" onclick="ResolutionStudio.ui.selectPreset('720p')">📺 HD 720p</button>
                <button id="resPreset_360p" class="retro-tab" onclick="ResolutionStudio.ui.selectPreset('360p')">📱 SD 360p</button>
                <button id="resPreset_thumbnail" class="retro-tab" onclick="ResolutionStudio.ui.selectPreset('thumbnail')">🖼️ Thumbnail 248×440</button>
                <button id="resPreset_custom" class="retro-tab" onclick="ResolutionStudio.ui.selectPreset('custom')">⚙️ Custom Size</button>
              </div>
            </section>

            <section class="retro-card">
              <div class="retro-card-header">
                <span class="card-title">ASPECT RATIO MODE</span>
              </div>
              <div class="card-body" style="padding: 16px; gap: 6px;">
                <button id="resAspect_keep" class="retro-pill active" onclick="ResolutionStudio.ui.selectAspect('keep')">Keep Original 1:1</button>
                <button id="resAspect_stretch" class="retro-pill" onclick="ResolutionStudio.ui.selectAspect('stretch')">Stretch Exact</button>
                <button id="resAspect_fit" class="retro-pill" onclick="ResolutionStudio.ui.selectAspect('fit')">Fit Within Box</button>
                <button id="resAspect_fill" class="retro-pill" onclick="ResolutionStudio.ui.selectAspect('fill')">Fill & Crop</button>
                <button id="resAspect_letterbox" class="retro-pill" onclick="ResolutionStudio.ui.selectAspect('letterbox')">Letterbox Padding</button>
              </div>
            </section>
          </aside>

          <!-- COLUMN 2: Center Workspace (65-70% Width) -->
          <main class="bento-col main-col">
            <!-- Hero Upload Dropzone Card -->
            <section id="resDropzone" class="retro-card hero-dropzone-card">
              <div class="retro-card-header">
                <span class="card-title">RESOLUTION PREPROCESSING INGESTION</span>
              </div>
              
              <div class="dropzone-body" id="resDropzoneBody">
                <input type="file" id="resFileInput" multiple accept="video/*" style="display: none;">
                <div class="pixel-drop-icon">📐</div>
                <div class="dropzone-title">DRAG & DROP VIDEO FILES FOR RESOLUTION STUDIO</div>
                <div class="dropzone-sub">PREPROCESS DIMENSIONS, ASPECT RATIOS & TIMELINE TRIMMING</div>
                
                <button class="retro-btn btn-green" onclick="document.getElementById('resFileInput').click()">
                  [ + SELECT VIDEOS FOR RES STUDIO ]
                </button>
                <div class="file-specs-hint">INDEPENDENT RESOLUTION QUEUE • PRESERVES 100% ORIGINAL FPS & AUDIO</div>
              </div>
            </section>

            <!-- Resolution Batch Queue Card -->
            <section class="retro-card queue-card">
              <div class="retro-card-header">
                <span class="card-title">RESOLUTION BATCH QUEUE</span>
                <div style="display:flex; gap:6px;">
                  <button id="resProcessAllBtn" class="retro-btn btn-xs btn-green" onclick="ResolutionStudio.ui.processAllQueue()">[ 📐 PROCESS ALL ]</button>
                  <button class="retro-btn btn-xs btn-danger" onclick="ResolutionStudio.ui.clearQueue()">[ ✕ CLEAR QUEUE ]</button>
                </div>
              </div>

              <div id="resQueueContainer" class="queue-list-body">
                <div id="resEmptyQueueBox" class="empty-retro-box">
                  <div class="pixel-empty-icon">📐</div>
                  <div class="empty-title">NO RESOLUTION QUEUED JOBS</div>
                  <div class="empty-sub">Drag video files above or click [ + SELECT VIDEOS FOR RES STUDIO ]</div>
                </div>
              </div>
            </section>
          </main>

          <!-- COLUMN 3: Right Settings & Live Estimation Panel (320px) -->
          <aside class="bento-col settings-col">
            <section class="retro-card settings-card">
              <div class="retro-card-header">
                <span class="card-title">LIVE OUTPUT ESTIMATION</span>
              </div>
              
              <div class="card-body">
                <!-- Custom Dimensions Group (Shown if Custom Selected) -->
                <div id="resCustomDimGroup" class="form-group" style="display:none;">
                  <div class="section-subtitle" style="margin-bottom:6px;">CUSTOM DIMENSIONS (MAX 16384)</div>
                  <div style="display:flex; gap:8px;">
                    <input type="number" id="resCustomW" value="1920" min="2" max="16384" step="2" class="retro-input" placeholder="W (e.g. 1920)" onchange="ResolutionStudio.ui.onCustomDimChange()">
                    <span style="font-weight:700; align-self:center;">×</span>
                    <input type="number" id="resCustomH" value="1080" min="2" max="16384" step="2" class="retro-input" placeholder="H (e.g. 1080)" onchange="ResolutionStudio.ui.onCustomDimChange()">
                  </div>
                  <div id="resValMsg" style="font-size:10px; color:#FF4D4D; margin-top:4px; display:none;">Must be positive even numbers!</div>
                </div>

                <!-- Live Estimation Readout Box -->
                <div style="background:var(--bg-panel); border:1.5px solid var(--border-dark); padding:16px; border-radius:6px; display:flex; flex-direction:column; gap:10px;">
                  <div>
                    <div class="section-subtitle">TARGET RESOLUTION</div>
                    <div id="resEstDimText" style="font-size:16px; font-weight:700; color:var(--accent-green);">1920 × 1080</div>
                  </div>
                  <div>
                    <div class="section-subtitle">ESTIMATED OUTPUT SIZE</div>
                    <div id="resEstSizeText" style="font-size:15px; font-weight:700;">~ 45.0 MB</div>
                  </div>
                  <div>
                    <div class="section-subtitle">ESTIMATED PROCESSING TIME</div>
                    <div id="resEstTimeText" style="font-size:13px; font-weight:700;">≈ 14.0 seconds</div>
                  </div>
                  <div>
                    <div class="section-subtitle">HARDWARE ACCELERATION</div>
                    <div id="resEstGpuText" style="font-size:11px; font-weight:700; color:var(--accent-green);">Hardware Acceleration Enabled</div>
                  </div>
                  <div>
                    <div class="section-subtitle">MEMORY FOOTPRINT</div>
                    <div id="resEstMemText" style="font-size:11px;">Medium (~180MB)</div>
                  </div>
                </div>

                <!-- Master Action Buttons -->
                <button id="resMainProcessBtn" class="retro-btn btn-green btn-block" style="padding: 12px; margin-top: 6px;" onclick="ResolutionStudio.ui.processAllQueue()">
                  [ 📐 PROCESS RESOLUTIONS ]
                </button>
              </div>
            </section>
          </aside>
        `;

        parentContainer.appendChild(resView);
        this._setupDropzone();
      }
    }

    _setupDropzone() {
      const dropzone = document.getElementById('resDropzoneBody');
      const fileInput = document.getElementById('resFileInput');

      if (dropzone && fileInput) {
        dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
        dropzone.addEventListener('drop', (e) => {
          e.preventDefault();
          dropzone.classList.remove('dragover');
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            this.handleFiles(Array.from(e.dataTransfer.files));
          }
        });

        fileInput.addEventListener('change', () => {
          if (fileInput.files && fileInput.files.length > 0) {
            this.handleFiles(Array.from(fileInput.files));
            fileInput.value = '';
          }
        });
      }
    }

    async handleFiles(files) {
      for (const file of files) {
        if (!file.type.startsWith('video/')) continue;
        const id = 'res_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        const origUrl = URL.revokeObjectURL ? URL.createObjectURL(file) : null;

        // Parse Video Metadata
        const meta = await this._parseVideoMeta(file, origUrl);

        const item = {
          id,
          file,
          origUrl,
          origWidth: meta.width,
          origHeight: meta.height,
          duration: meta.duration,
          fps: meta.fps,
          audioBuffer: meta.audioBuffer,
          audioChannels: meta.audioChannels,
          audioSampleRate: meta.audioSampleRate,
          status: 'queued',
          progress: 0,
          processedBlob: null,
          processedUrl: null,
          processTimeSec: null,
          overrideSettings: null
        };

        window.ResolutionStudio.state.addItem(item);
      }

      this.refreshQueueUI();
      this.updateEstimationPanel();
    }

    async _parseVideoMeta(file, origUrl) {
      let width = 1920, height = 1080, duration = 30, fps = 30;
      if (typeof window.getVideoInfo === 'function') {
        try {
          const info = await window.getVideoInfo(file);
          width = info.origW || 1920;
          height = info.origH || 1080;
          duration = info.duration || 30;
          fps = info.fps || 30;
        } catch (e) {}
      }

      // Decode Audio Track
      let audioBuffer = null;
      let audioChannels = 2;
      let audioSampleRate = 48000;
      try {
        const ab = await file.arrayBuffer();
        const actx = new (window.AudioContext || window.webkitAudioContext)();
        audioBuffer = await actx.decodeAudioData(ab);
        audioChannels = Math.min(2, audioBuffer.numberOfChannels);
        audioSampleRate = audioBuffer.sampleRate;
        actx.close();
      } catch (e) {
        console.warn('[ResolutionUI] Audio track decoding skipped or not present:', e.message);
      }

      return {
        width,
        height,
        duration,
        fps,
        audioBuffer,
        audioChannels,
        audioSampleRate
      };
    }

    selectPreset(preset) {
      ['1080p', '720p', '360p', 'thumbnail', 'custom'].forEach(p => {
        const btn = document.getElementById(`resPreset_${p}`);
        if (btn) btn.className = `retro-tab ${p === preset ? 'active' : ''}`;
      });

      const customGroup = document.getElementById('resCustomDimGroup');
      if (customGroup) customGroup.style.display = (preset === 'custom') ? 'block' : 'none';

      window.ResolutionStudio.state.setGlobalSettings({ preset });
      this.updateEstimationPanel();
    }

    selectAspect(aspect) {
      ['keep', 'stretch', 'fit', 'fill', 'letterbox'].forEach(a => {
        const btn = document.getElementById(`resAspect_${a}`);
        if (btn) btn.className = `retro-pill ${a === aspect ? 'active' : ''}`;
      });

      window.ResolutionStudio.state.setGlobalSettings({ aspectRatio: aspect });
      this.updateEstimationPanel();
    }

    onCustomDimChange() {
      const wInput = document.getElementById('resCustomW');
      const hInput = document.getElementById('resCustomH');
      const msg = document.getElementById('resValMsg');

      let w = parseInt(wInput.value) || 1920;
      let h = parseInt(hInput.value) || 1080;

      // 16K limit & Even number validation
      w = Math.min(16384, Math.max(2, Math.round(w / 2) * 2));
      h = Math.min(16384, Math.max(2, Math.round(h / 2) * 2));

      wInput.value = w;
      hInput.value = h;
      if (msg) msg.style.display = 'none';

      window.ResolutionStudio.state.setGlobalSettings({ customW: w, customH: h });
      this.updateEstimationPanel();
    }

    updateEstimationPanel() {
      const queue = window.ResolutionStudio.state.queue;
      const settings = window.ResolutionStudio.state.globalSettings;
      const firstItem = queue[0] || { origWidth: 1920, origHeight: 1080, duration: 30, file: { size: 50 * 1024 * 1024 } };

      const est = window.ResolutionStudio.estimator.estimateOutput({
        width: firstItem.origWidth,
        height: firstItem.origHeight,
        duration: firstItem.duration,
        fileSize: firstItem.file ? firstItem.file.size : 50 * 1024 * 1024,
        fps: firstItem.fps || 24
      }, settings);

      const dimEl = document.getElementById('resEstDimText');
      const sizeEl = document.getElementById('resEstSizeText');
      const timeEl = document.getElementById('resEstTimeText');
      const gpuEl = document.getElementById('resEstGpuText');
      const memEl = document.getElementById('resEstMemText');

      if (dimEl) dimEl.innerText = `${est.targetWidth} × ${est.targetHeight}`;
      if (sizeEl) sizeEl.innerText = `~ ${est.estimatedSizeMB} MB`;
      if (timeEl) timeEl.innerText = `≈ ${est.estimatedProcessingTimeSec} seconds`;
      if (gpuEl) gpuEl.innerText = est.gpuLoad;
      if (memEl) memEl.innerText = est.memoryUsage;
    }

    refreshQueueUI() {
      const queueContainer = document.getElementById('resQueueContainer');
      const emptyBox = document.getElementById('resEmptyQueueBox');
      const queue = window.ResolutionStudio.state.queue;

      if (!queueContainer) return;

      // Always clear existing item cards from DOM first!
      const cards = queueContainer.querySelectorAll('.queue-card-item');
      cards.forEach(c => c.remove());

      if (queue.length === 0) {
        if (emptyBox) emptyBox.style.display = 'flex';
        return;
      }
      if (emptyBox) emptyBox.style.display = 'none';

      queue.forEach(item => {
        const card = document.createElement('div');
        card.className = 'queue-card-item';
        card.id = `res_card_${item.id}`;

        const settings = item.overrideSettings || window.ResolutionStudio.state.globalSettings;
        const targetW = item.targetWidth || item.origWidth;
        const targetH = item.targetHeight || item.origHeight;

        card.innerHTML = `
          <div class="queue-card-body">
            <div class="queue-card-info-row">
              <div>
                <div class="file-name-heading">${item.file.name}</div>
                <div class="file-meta-sub">${item.origWidth}×${item.origHeight} → <strong>${targetW}×${targetH}</strong> • ${item.duration.toFixed(1)}s @ ${item.fps || 24} FPS</div>
              </div>
              <span id="res_badge_${item.id}" class="retro-badge">${item.status.toUpperCase()}</span>
            </div>

            <!-- Interactive Trim Slider -->
            <div style="background:var(--bg-panel); border:1px solid var(--border-dark); padding:10px; border-radius:4px; margin-top:6px;">
              <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:700; margin-bottom:4px;">
                <span>TRIM TIMELINE</span>
                <span>${(settings.trimStart || 0).toFixed(1)}s - ${(settings.trimEnd || item.duration).toFixed(1)}s</span>
              </div>
              <div style="display:flex; gap:8px;">
                <input type="range" min="0" max="${item.duration}" step="0.1" value="${settings.trimStart || 0}" style="flex:1;" onchange="ResolutionStudio.ui.updateTrimStart('${item.id}', this.value)">
                <input type="range" min="0" max="${item.duration}" step="0.1" value="${settings.trimEnd || item.duration}" style="flex:1;" onchange="ResolutionStudio.ui.updateTrimEnd('${item.id}', this.value)">
              </div>
            </div>

            <!-- Progress Bar -->
            <div id="res_progressBg_${item.id}" class="retro-progress-bg" style="display:${item.status === 'processing' ? 'block' : 'none'};">
              <div id="res_progressFill_${item.id}" class="retro-progress-fill" style="width:${item.progress}%;"></div>
            </div>

            <!-- Action Buttons -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
              <div style="display:flex; gap:6px;">
                <button class="retro-btn btn-xs" onclick="ResolutionStudio.ui.processSingleItem('${item.id}')">[ 📐 PROCESS ]</button>
                ${item.processedBlob ? `<button class="retro-btn btn-xs btn-green" onclick="ResolutionStudio.transfer.sendToCompression(ResolutionStudio.state.getItem('${item.id}'))">[ ⚡ SEND TO COMPRESSION ]</button>` : ''}
                ${item.processedBlob ? `<button class="retro-btn btn-xs" onclick="ResolutionStudio.transfer.exportWithoutCompression(ResolutionStudio.state.getItem('${item.id}'))">[ ⬇ EXPORT ]</button>` : ''}
                ${item.processedBlob ? `<button class="retro-btn btn-xs" onclick="ResolutionStudio.preview.openComparisonModal(ResolutionStudio.state.getItem('${item.id}'))">[ 👁 TRUST COMPARISON ]</button>` : ''}
              </div>
              <button class="retro-btn btn-xs btn-danger" onclick="ResolutionStudio.ui.removeItem('${item.id}')">[ ✕ REMOVE ]</button>
            </div>
          </div>
        `;

        queueContainer.appendChild(card);
      });
    }

    updateTrimStart(id, val) {
      const item = window.ResolutionStudio.state.getItem(id);
      if (item) {
        item.overrideSettings = item.overrideSettings || { ...window.ResolutionStudio.state.globalSettings };
        item.overrideSettings.trimStart = parseFloat(val);
        this.refreshQueueUI();
        this.updateEstimationPanel();
      }
    }

    updateTrimEnd(id, val) {
      const item = window.ResolutionStudio.state.getItem(id);
      if (item) {
        item.overrideSettings = item.overrideSettings || { ...window.ResolutionStudio.state.globalSettings };
        item.overrideSettings.trimEnd = parseFloat(val);
        this.refreshQueueUI();
        this.updateEstimationPanel();
      }
    }

    async processSingleItem(id) {
      const item = window.ResolutionStudio.state.getItem(id);
      if (!item) return;

      item.status = 'processing';
      const badge = document.getElementById(`res_badge_${id}`);
      const progBg = document.getElementById(`res_progressBg_${id}`);
      const progFill = document.getElementById(`res_progressFill_${id}`);

      if (badge) badge.innerText = 'PROCESSING...';
      if (progBg) progBg.style.display = 'block';

      try {
        const outputBlob = await window.ResolutionStudio.processor.processItem(item, (percent) => {
          item.progress = percent;
          if (badge) badge.innerText = `PROCESSING (${percent}%)`;
          if (progFill) progFill.style.width = percent + '%';
        });

        item.processedBlob = outputBlob;
        item.processedUrl = URL.createObjectURL(outputBlob);
        item.status = 'completed';

        if (badge) badge.innerText = `✓ COMPLETED in ${item.processTimeSec}s`;
        if (progBg) progBg.style.display = 'none';

        this.refreshQueueUI();

      } catch (err) {
        console.error('[ResolutionUI] Processing error:', err);
        item.status = 'error';
        if (badge) badge.innerText = '❌ FAILED';
        if (progBg) progBg.style.display = 'none';
        alert(`Resolution Processing Failed for "${item.file.name}":\n${err.message}`);
      }
    }

    async processAllQueue() {
      const queue = window.ResolutionStudio.state.queue;
      for (const item of queue) {
        if (item.status !== 'completed') {
          await this.processSingleItem(item.id);
        }
      }
    }

    removeItem(id) {
      window.ResolutionStudio.state.removeItem(id);
      this.refreshQueueUI();
      this.updateEstimationPanel();
    }

    clearQueue() {
      window.ResolutionStudio.state.clearQueue();
      this.refreshQueueUI();
      this.updateEstimationPanel();
    }
  }

  window.ResolutionStudio.ui = new ResolutionUIRenderer();
})();
