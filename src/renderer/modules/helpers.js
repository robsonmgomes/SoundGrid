(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SGHelpers = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.ceil(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function padKey(tabId, index) {
    return `${tabId}:${index}`;
  }

  function pickNonAdjacentColor(pads, index, visiblePadCount, maxPadCount, colorPresets, randomFn = Math.random) {
    const list = Array.isArray(pads) ? pads : [];
    const cols = visiblePadCount === maxPadCount ? 10 : 7;
    const rows = visiblePadCount === maxPadCount ? 7 : 5;
    const row = Math.floor(index / cols);
    const col = index % cols;

    const forbidden = new Set();
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const neighbor = list[nr * cols + nc];
        if (neighbor?.color) forbidden.add(neighbor.color.toLowerCase());
      }
    }

    const candidates = colorPresets.filter((hex) => !forbidden.has(hex.toLowerCase()));
    const pool = candidates.length > 0 ? candidates : colorPresets;
    if (pool.length === 0) return '';
    return pool[Math.floor(randomFn() * pool.length)] || '';
  }

  function parseArtistAndTitle(rawName) {
    const cleaned = String(rawName || '').trim().replace(/^\d{1,3}\s*[-–.]\s*/, '');
    const match = cleaned.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (!match) {
      return { artist: '', title: cleaned || String(rawName || '').trim() };
    }
    return {
      artist: match[1].trim(),
      title: match[2].trim()
    };
  }

  function normalizeFilePath(filePath) {
    return String(filePath || '').trim().toLowerCase();
  }

  function findDuplicatePadIndex(pads, filePath, excludeIndex = -1) {
    const target = normalizeFilePath(filePath);
    if (!target) return -1;
    const list = Array.isArray(pads) ? pads : [];
    return list.findIndex(
      (pad, idx) =>
        idx !== excludeIndex &&
        pad &&
        pad.sourceType !== 'youtube' &&
        normalizeFilePath(pad.filePath) === target
    );
  }

  function findDuplicateYouTubeIndex(pads, youtubeId, excludeIndex = -1) {
    const target = String(youtubeId || '').trim();
    if (!target) return -1;
    const list = Array.isArray(pads) ? pads : [];
    return list.findIndex(
      (pad, idx) => idx !== excludeIndex && pad && pad.sourceType === 'youtube' && pad.youtubeId === target
    );
  }

  function extractYouTubeVideoId(rawUrl) {
    const text = String(rawUrl || '').trim();
    if (!text) return null;
    try {
      const parsed = new URL(text);
      const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
      if (host === 'youtu.be') {
        const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
      if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'm.youtube.com') {
        const v = parsed.searchParams.get('v');
        if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (
          (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') &&
          /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')
        ) {
          return parts[1];
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  function formatAudioDeviceLabel(rawLabel, deviceId) {
    const label = String(rawLabel || '').trim() || `Dispositivo (${String(deviceId).slice(0, 8)})`;
    if (/\bmain\b/i.test(label) && !/\[1[–-]2\]/.test(label)) {
      return `${label} [1–2]`;
    }
    if (/\baux\b/i.test(label) && !/\[3[–-]4\]/.test(label)) {
      return `${label} [3–4]`;
    }
    return label;
  }

  return {
    formatTime,
    padKey,
    pickNonAdjacentColor,
    parseArtistAndTitle,
    normalizeFilePath,
    findDuplicatePadIndex,
    findDuplicateYouTubeIndex,
    extractYouTubeVideoId,
    formatAudioDeviceLabel
  };
});
