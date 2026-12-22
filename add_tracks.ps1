param()
$file = "d:\Documents\ALL Tools\Shrinker\Shrinker_Studio_Standalone.html"
$content = [System.IO.File]::ReadAllText($file, [System.Text.Encoding]::UTF8)

# ─────────────────────────────────────────────────────────────────────────────
# 1. Replace handleFiles to probe tracks BEFORE creating card DOM
# ─────────────────────────────────────────────────────────────────────────────
$oldHandle = @'
  function handleFiles(files) {
    const validFiles = files.filter(f => f.type.startsWith('video/') || /\.(mp4|mov|mkv|avi|webm)$/i.test(f.name));
    if (validFiles.length > 0) {
      const config = getConfig();
      for (const file of validFiles) {
        const item = {
          id: 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
          file,
          status: 'staged',
          progress: 0,
          isPaused: false,
          isCancelled: false,
          outputBlob: null,
          outputUrl: null,
          originalSizeMB: (file.size / 1024 / 1024).toFixed(2),
          compressedSizeMB: null,
          savedRatio: 0,
          config
        };

        queue.push(item);
        createQueueCardDOM(item);
      }
    }
  }
'@

$newHandle = @'
  function handleFiles(files) {
    const validFiles = files.filter(f => f.type.startsWith('video/') || /\.(mp4|mov|mkv|avi|webm)$/i.test(f.name));
    if (validFiles.length === 0) return;

    const config = getConfig();
    for (const file of validFiles) {
      const item = {
        id: 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
        file,
        status: 'staged',
        progress: 0,
        isPaused: false,
        isCancelled: false,
        outputBlob: null,
        outputUrl: null,
        originalSizeMB: (file.size / 1024 / 1024).toFixed(2),
        compressedSizeMB: null,
        savedRatio: 0,
        config,
        // Track metadata (populated after probing)
        audioTracks:    [],
        subtitleTracks: [],
        selectedAudioTrack:    0,
        selectedSubtitleTrack: -1   // -1 = none / burn-in not requested
      };

      queue.push(item);

      // Probe the video file for available audio + subtitle tracks
      probeVideoTracks(item, function() {
        createQueueCardDOM(item);
      });
    }
  }

  // ── Probe audio & subtitle tracks from the browser's HTMLVideoElement ──────
  function probeVideoTracks(item, callback) {
    const probeVid = document.createElement('video');
    probeVid.preload = 'metadata';
    probeVid.src = URL.createObjectURL(item.file);

    probeVid.onloadedmetadata = function() {
      // --- Audio tracks (HTMLAudioTrackList — Chrome/Edge, MKV multi-audio) ---
      const aList = probeVid.audioTracks;
      if (aList && aList.length > 0) {
        for (let i = 0; i < aList.length; i++) {
          const t = aList[i];
          item.audioTracks.push({
            index: i,
            label: t.label || ('Audio ' + (i + 1)),
            language: t.language || '',
            kind: t.kind || 'main',
            id: t.id || String(i)
          });
        }
      } else {
        // Fallback: assume at least 1 audio track (hidden by browser)
        item.audioTracks.push({ index: 0, label: 'Audio 1 (Default)', language: '', kind: 'main', id: '0' });
      }

      // --- Text / Subtitle tracks (HTMLTextTrackList — broadly supported) ---
      const tList = probeVid.textTracks;
      if (tList && tList.length > 0) {
        for (let i = 0; i < tList.length; i++) {
          const t = tList[i];
          if (t.kind === 'subtitles' || t.kind === 'captions' || t.kind === 'descriptions') {
            item.subtitleTracks.push({
              index: i,
              label: t.label || ('Subtitle ' + (i + 1)),
              language: t.language || '',
              kind: t.kind
            });
          }
        }
      }

      URL.revokeObjectURL(probeVid.src);
      callback();
    };

    probeVid.onerror = function() {
      // If probe fails, still create card with default single audio track
      item.audioTracks.push({ index: 0, label: 'Audio 1 (Default)', language: '', kind: 'main', id: '0' });
      URL.revokeObjectURL(probeVid.src);
      callback();
    };
  }
'@

$content = $content.Replace($oldHandle, $newHandle)

# ─────────────────────────────────────────────────────────────────────────────
# 2. Replace createQueueCardDOM to add the track info row
# ─────────────────────────────────────────────────────────────────────────────
$oldCard = @'
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-size: 15px; font-weight: 700; color: var(--text-main);">${item.file.name}</div>
          <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">${item.originalSizeMB} MB • Ready for Compression</div>
        </div>
'@

$newCard = @'
    // ── Build track selector HTML ────────────────────────────────────────────
    const hasMultiAudio = item.audioTracks && item.audioTracks.length > 1;
    const hasSubs       = item.subtitleTracks && item.subtitleTracks.length > 0;

    let trackRowHTML = '';
    if (hasMultiAudio || hasSubs) {
      let audioSelHTML = '';
      if (hasMultiAudio) {
        const opts = item.audioTracks.map((t, i) =>
          `<option value="${i}"${i === 0 ? ' selected' : ''}>${t.label}${t.language ? ' [' + t.language + ']' : ''}</option>`
        ).join('');
        audioSelHTML = `
          <div style="display:flex;align-items:center;gap:6px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" stroke-width="2.2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
            <span style="font-size:11px;color:var(--text-muted);">Audio:</span>
            <select id="audioSel_${item.id}" style="font-size:11px;padding:2px 6px;border-radius:7px;border:1px solid rgba(35,83,50,0.2);background:rgba(244,242,233,0.7);color:var(--text-main);cursor:pointer;outline:none;">${opts}</select>
          </div>`;
      }

      let subSelHTML = '';
      if (hasSubs) {
        const subOpts = `<option value="-1" selected>None (No Subtitles)</option>` +
          item.subtitleTracks.map((t, i) =>
            `<option value="${i}">${t.label}${t.language ? ' [' + t.language + ']' : ''}</option>`
          ).join('');
        subSelHTML = `
          <div style="display:flex;align-items:center;gap:6px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" stroke-width="2.2"><rect x="2" y="7" width="20" height="15" rx="2"/><path d="M17 2l-5 5-5-5"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="7" y1="16" x2="13" y2="16"/></svg>
            <span style="font-size:11px;color:var(--text-muted);">Subtitles:</span>
            <select id="subSel_${item.id}" style="font-size:11px;padding:2px 6px;border-radius:7px;border:1px solid rgba(35,83,50,0.2);background:rgba(244,242,233,0.7);color:var(--text-main);cursor:pointer;outline:none;">${subOpts}</select>
          </div>`;
      }

      trackRowHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:8px;padding:8px 12px;border-radius:10px;background:rgba(35,83,50,0.05);border:1px solid rgba(35,83,50,0.12);">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          <span style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;">Tracks</span>
          ${audioSelHTML}
          ${subSelHTML}
        </div>`;
    } else {
      // Single audio track — show as info pill
      trackRowHTML = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
          <span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:2px 8px;border-radius:9999px;background:rgba(35,83,50,0.08);color:var(--accent-green);">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
            1 Audio Track
          </span>
          <span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:2px 8px;border-radius:9999px;background:rgba(35,83,50,0.05);color:var(--text-muted);">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="15" rx="2"/></svg>
            No Subtitles
          </span>
        </div>`;
    }

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-size: 15px; font-weight: 700; color: var(--text-main);">${item.file.name}</div>
          <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">${item.originalSizeMB} MB • Ready for Compression</div>
          ${trackRowHTML}
        </div>
'@

$content = $content.Replace($oldCard, $newCard)

# ─────────────────────────────────────────────────────────────────────────────
# 3. After card is appended, wire up the track selectors
# ─────────────────────────────────────────────────────────────────────────────
$oldWire = @'
    queueContainer.appendChild(card);
    updateDownloadAllVisibility();

    const btnPause = card.querySelector(`#btnPause_${item.id}`);
'@

$newWire = @'
    queueContainer.appendChild(card);
    updateDownloadAllVisibility();

    // Wire up track selectors
    const audioSel = card.querySelector(`#audioSel_${item.id}`);
    if (audioSel) {
      audioSel.addEventListener('change', (e) => {
        item.selectedAudioTrack = parseInt(e.target.value);
      });
    }
    const subSel = card.querySelector(`#subSel_${item.id}`);
    if (subSel) {
      subSel.addEventListener('change', (e) => {
        item.selectedSubtitleTrack = parseInt(e.target.value);
      });
    }

    const btnPause = card.querySelector(`#btnPause_${item.id}`);
'@

$content = $content.Replace($oldWire, $newWire)

# ─────────────────────────────────────────────────────────────────────────────
# 4. In compressVideoCustom, honour selectedAudioTrack via audioTracks API
# ─────────────────────────────────────────────────────────────────────────────
$oldAudioEl = @'
      // Separate unmuted audio element for AudioContext capture
      var audioEl = document.createElement('audio');
      audioEl.src = video.src;
      audioEl.muted = false;
      audioEl.playsInline = true;
'@

$newAudioEl = @'
      // Separate unmuted audio element for AudioContext capture
      var audioEl = document.createElement('audio');
      audioEl.src = video.src;
      audioEl.muted = false;
      audioEl.playsInline = true;

      // Activate only the user-selected audio track (if browser supports audioTracks API)
      audioEl.onloadedmetadata = function() {
        var desiredIdx = (item.selectedAudioTrack !== undefined) ? item.selectedAudioTrack : 0;
        if (audioEl.audioTracks && audioEl.audioTracks.length > 1) {
          for (var ai = 0; ai < audioEl.audioTracks.length; ai++) {
            audioEl.audioTracks[ai].enabled = (ai === desiredIdx);
          }
        }
      };
'@

$content = $content.Replace($oldAudioEl, $newAudioEl)

# ─────────────────────────────────────────────────────────────────────────────
# Write the file back
# ─────────────────────────────────────────────────────────────────────────────
[System.IO.File]::WriteAllText($file, $content, [System.Text.Encoding]::UTF8)
Write-Host "Done. Lines: $((Get-Content $file).Count)"
