const TAB_CATALOG = [
  { id: 'musicas', label: 'Músicas', desc: 'Playlists e músicas completas' },
  { id: 'sfx', label: 'SFX', desc: 'Efeitos sonoros rápidos' },
  { id: 'fx', label: 'FX', desc: 'Transições e impactos' },
  { id: 'trilhas', label: 'Trilhas', desc: 'Trilhas de fundo' },
  { id: 'vinhetas', label: 'Vinhetas', desc: 'Vinhetas e assinaturas' }
];

const MAX_PAD_COUNT = 70;
const DEFAULT_PAD_COUNT = 35;
const PAD_SHORTCUT_KEYS = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
  'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P',
  'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'
];

const COLOR_PRESETS = [
  '#ef4444', '#dc2626', '#b91c1c', '#f97316', '#ea580c', '#c2410c',
  '#f59e0b', '#d97706', '#b45309', '#eab308', '#ca8a04', '#84cc16',
  '#65a30d', '#22c55e', '#16a34a', '#15803d', '#10b981', '#059669',
  '#14b8a6', '#0d9488', '#06b6d4', '#0891b2', '#0ea5e9', '#0284c7',
  '#3b82f6', '#2563eb', '#1d4ed8', '#6366f1', '#4f46e5', '#8b5cf6',
  '#7c3aed', '#a855f7', '#d946ef', '#ec4899', '#e11d48', '#475569'
];
const DEFAULT_COLORS = {
  musicas: '#1e3a5f',
  sfx: '#4c1d95',
  fx: '#0f766e',
  trilhas: '#92400e',
  vinhetas: '#831843'
};

let config = null;

// Active playback per pad key: `${tabId}:${index}` -> { audio, tabId, index, fadeTimer }
const activePlayers = new Map();
const playedPadsInSession = new Set(); // `${tabId}:${index}`
let pflPlayer = null; // { key, audio }

// Custom order per tab: tabId -> number[] (pad indices in play order)
const customOrders = new Map();
const activePlaylistFiles = new Map(); // tabId -> last saved/loaded .json path

// Playlist queue state
const queueState = {
  mode: null, // 'all' | 'order' | null
  tabId: null,
  items: [], // pad indices
  cursor: -1,
  repeat: false
};

// Editing modal state
let editingPad = null; // { tabId, index, draftSourceType, draftFilePath, draftFileUrl, draftYoutubeId, draftYoutubeUrl }

let ytBridgePromise = null;
let ytBridgeFrame = null;
let ytHostOrigin = '';
let ytSeq = 0;
let draggedPadIndex = null;
let globalPlayGeneration = 0;
let persistDebounceTimer = null;
const padPlayTokens = new Map(); // key -> token
const ytPlayersById = new Map(); // playerId -> playerEntry

// DOM refs
const tabsListEl = document.getElementById('tabs-list');
const padGridEl = document.getElementById('pad-grid');
const playlistNameInput = document.getElementById('playlist-name-input');
const gridSearchInput = document.getElementById('grid-search-input');
const savedPlaylistsSelect = document.getElementById('saved-playlists-select');
const btnDeleteProfile = document.getElementById('btn-delete-profile');
const btnNewPlaylist = document.getElementById('btn-new-playlist');
const btnSaveProfile = document.getElementById('btn-save-profile');
const btnGridSize = document.getElementById('btn-grid-size');
const btnLiveLock = document.getElementById('btn-live-lock');
const ytPlayersHostEl = document.getElementById('yt-players-host');
const orderCountEl = document.getElementById('order-count');
const playbackStatusEl = document.getElementById('playback-status');
const liveClockEl = document.getElementById('live-clock');
const connectionStatusWrapEl = document.getElementById('connection-status-wrap');
const connectionStatusEl = document.getElementById('connection-status');
const btnMuteMaster = document.getElementById('btn-mute-master');
const masterVolumeEl = document.getElementById('master-volume');
const masterVolumeValueEl = document.getElementById('master-volume-value');
const masterPanKnobEl = document.getElementById('master-pan-knob');
const masterPanPointerEl = document.getElementById('master-pan-pointer');
const masterPanValueEl = document.getElementById('master-pan-value');
const vuMeterEl = document.getElementById('vu-meter');
const fadeSelectEl = document.getElementById('fade-select');

const btnPrevTrack = document.getElementById('btn-prev-track');
const btnPlayAll = document.getElementById('btn-play-all');
const iconPlayNormal = document.getElementById('icon-play-normal');
const iconPlayContinuous = document.getElementById('icon-play-continuous');
const btnPauseAll = document.getElementById('btn-pause-all');
const btnNextTrack = document.getElementById('btn-next-track');
const btnPlayOrder = document.getElementById('btn-play-order');
const btnPlayShuffle = document.getElementById('btn-play-shuffle');
const btnRepeat = document.getElementById('btn-repeat');
const btnClearOrder = document.getElementById('btn-clear-order');
const btnBackupSave = document.getElementById('btn-backup-save');
const btnBackupLoad = document.getElementById('btn-backup-load');
const btnStopAll = document.getElementById('btn-stop-all');
const btnSettings = document.getElementById('btn-settings');

const settingsDialog = document.getElementById('settings-dialog');
const tabsTogglesEl = document.getElementById('tabs-toggles');
const singleTrackCheckbox = document.getElementById('setting-single-track');
const normalizeAudioCheckbox = document.getElementById('setting-normalize-audio');
const keyboardShortcutsCheckbox = document.getElementById('setting-keyboard-shortcuts');
const minimizeToTrayCheckbox = document.getElementById('setting-minimize-to-tray');
const midiEnabledCheckbox = document.getElementById('setting-midi-enabled');
const midiStatusEl = document.getElementById('midi-status');
const themeSelect = document.getElementById('setting-theme');
const btnRelocateFolder = document.getElementById('btn-relocate-folder');
const btnExportZip = document.getElementById('btn-export-zip');
const exportZipStatusEl = document.getElementById('export-zip-status');
const exportZipBarEl = document.getElementById('export-zip-bar');
const exportZipTextEl = document.getElementById('export-zip-text');
const appVersionLabelEl = document.getElementById('app-version-label');
const btnCheckUpdates = document.getElementById('btn-check-updates');
const btnInstallUpdate = document.getElementById('btn-install-update');
const updaterStatusBoxEl = document.getElementById('updater-status-box');
const updaterProgressBarEl = document.getElementById('updater-progress-bar');
const updaterStatusTextEl = document.getElementById('updater-status-text');
const crossfadeCheckbox = document.getElementById('setting-crossfade');
const crossfadeSecondsSelect = document.getElementById('setting-crossfade-seconds');
const cuePointsCheckbox = document.getElementById('setting-cue-points');
const duckingCheckbox = document.getElementById('setting-ducking');
const duckingPercentSelect = document.getElementById('setting-ducking-percent');
const eqEnabledCheckbox = document.getElementById('setting-eq-enabled');
const eqControlsEl = document.getElementById('eq-controls');
const eqBassInput = document.getElementById('setting-eq-bass');
const eqMidInput = document.getElementById('setting-eq-mid');
const eqTrebleInput = document.getElementById('setting-eq-treble');
const eqBassValEl = document.getElementById('eq-bass-val');
const eqMidValEl = document.getElementById('eq-mid-val');
const eqTrebleValEl = document.getElementById('eq-treble-val');
const btnEqReset = document.getElementById('btn-eq-reset');
const boldFocusSelect = document.getElementById('setting-bold-focus');
const randomColorsCheckbox = document.getElementById('setting-random-colors');
const autoCompactCheckbox = document.getElementById('setting-auto-compact');
const btnRandomizeColors = document.getElementById('btn-randomize-colors');
const audioOutputSelect = document.getElementById('audio-output-select');
const btnTestOutput = document.getElementById('btn-test-output');
const pflEnabledCheckbox = document.getElementById('setting-pfl-enabled');
const pflStrictCheckbox = document.getElementById('setting-pfl-strict');
const pflOutputSelect = document.getElementById('pfl-output-select');
const btnTestPfl = document.getElementById('btn-test-pfl');
const pflVolumeInput = document.getElementById('setting-pfl-volume');
const pflVolumeValueEl = document.getElementById('pfl-volume-value');
const btnOpenDataFolder = document.getElementById('btn-open-data-folder');
const btnOpenLogsFolder = document.getElementById('btn-open-logs-folder');

const padDialog = document.getElementById('pad-dialog');
const padForm = document.getElementById('pad-form');
const padDialogTitle = document.getElementById('pad-dialog-title');
const btnPadPickFile = document.getElementById('btn-pad-pick-file');
const padFilePathEl = document.getElementById('pad-file-path');
const padYoutubeInput = document.getElementById('pad-youtube-input');
const btnPadUseYoutube = document.getElementById('btn-pad-use-youtube');
const padNameInput = document.getElementById('pad-name-input');
const padColorInput = document.getElementById('pad-color-input');
const colorPresetsEl = document.getElementById('color-presets');
const btnClearColor = document.getElementById('btn-clear-color');
const padVolumeInput = document.getElementById('pad-volume-input');
const padVolumeValueEl = document.getElementById('pad-volume-value');
const padLoopInput = document.getElementById('pad-loop-input');
const padCueGroupEl = document.getElementById('pad-cue-group');
const padCueInInput = document.getElementById('pad-cue-in-input');
const padCueOutInput = document.getElementById('pad-cue-out-input');
const btnPadRemove = document.getElementById('btn-pad-remove');
const saveAsDialog = document.getElementById('save-as-dialog');
const saveAsForm = document.getElementById('save-as-form');
const saveAsNameInput = document.getElementById('save-as-name-input');
const saveAsExportFileCheckbox = document.getElementById('save-as-export-file');
const confirmDialog = document.getElementById('confirm-dialog');
const confirmMessageEl = document.getElementById('confirm-message');
const btnConfirmOk = document.getElementById('btn-confirm-ok');
const btnConfirmCancel = document.getElementById('btn-confirm-cancel');
const toastContainerEl = document.getElementById('toast-container');

function askConfirm(message) {
  return new Promise((resolve) => {
    confirmMessageEl.textContent = message;
    const cleanup = (result) => {
      btnConfirmOk.removeEventListener('click', onOk);
      btnConfirmCancel.removeEventListener('click', onCancel);
      confirmDialog.removeEventListener('cancel', onCancel);
      if (confirmDialog.open) confirmDialog.close();
      resolve(result);
    };
    const onOk = () => cleanup(true);
    const onCancel = () => cleanup(false);
    btnConfirmOk.addEventListener('click', onOk, { once: true });
    btnConfirmCancel.addEventListener('click', onCancel, { once: true });
    confirmDialog.addEventListener('cancel', onCancel, { once: true });
    confirmDialog.showModal();
  });
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toastContainerEl.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

const {
  formatTime,
  padKey,
  parseArtistAndTitle,
  normalizeFilePath,
  extractYouTubeVideoId,
  formatAudioDeviceLabel
} = window.SGHelpers;

function pickNonAdjacentColor(tabId, index) {
  return window.SGHelpers.pickNonAdjacentColor(
    config?.tabs?.[tabId],
    index,
    getVisiblePadCount(),
    MAX_PAD_COUNT,
    COLOR_PRESETS
  );
}

function getDefaultNewPadColor(tabId, index) {
  if (!config?.randomColorsOnAdd) return '';
  return pickNonAdjacentColor(tabId, index);
}

function applyRandomColorsToTab(tabId) {
  const pads = config.tabs[tabId] || [];
  let count = 0;
  for (let i = 0; i < pads.length; i++) {
    if (pads[i]) {
      pads[i].color = pickNonAdjacentColor(tabId, i);
      count++;
    }
  }
  return count;
}

async function removePadAt(tabId, index) {
  stopPad(tabId, index, false);
  const pads = config.tabs[tabId];
  const visibleCount = getVisiblePadCount();
  pads[index] = null;
  playedPadsInSession.delete(padKey(tabId, index));

  const order = getOrderList(tabId);
  const pos = order.indexOf(index);
  if (pos !== -1) order.splice(pos, 1);

  if (config.autoCompactOnRemove && index < visibleCount) {
    for (let i = index; i < visibleCount - 1; i++) {
      pads[i] = pads[i + 1];
    }
    pads[visibleCount - 1] = null;

    // Remap customOrders indices > index
    for (let i = 0; i < order.length; i++) {
      if (order[i] > index && order[i] < visibleCount) {
        order[i] = order[i] - 1;
      }
    }

    // Remap queueState.items and cursor if active on this tab
    if (queueState.tabId === tabId && Array.isArray(queueState.items)) {
      const remapped = [];
      let newCursor = queueState.cursor;
      for (let i = 0; i < queueState.items.length; i++) {
        const itemIdx = queueState.items[i];
        if (itemIdx === index) {
          if (i <= queueState.cursor) newCursor = Math.max(-1, newCursor - 1);
          continue;
        }
        remapped.push(itemIdx > index && itemIdx < visibleCount ? itemIdx - 1 : itemIdx);
      }
      queueState.items = remapped;
      queueState.cursor = Math.min(newCursor, remapped.length - 1);
    }

    // Remap activePlayers keys and indices > index
    const shiftedPlayers = [];
    for (const [k, p] of activePlayers.entries()) {
      if (p.tabId === tabId && p.index > index && p.index < visibleCount) {
        shiftedPlayers.push([k, p]);
      }
    }
    for (const [k] of shiftedPlayers) {
      activePlayers.delete(k);
    }
    for (const [, p] of shiftedPlayers) {
      p.index = p.index - 1;
      activePlayers.set(padKey(tabId, p.index), p);
    }

    // Remap playedPadsInSession markers > index
    const shiftedPlayed = [];
    for (const k of playedPadsInSession) {
      if (k.startsWith(`${tabId}:`)) {
        const idx = Number(k.slice(tabId.length + 1));
        if (Number.isInteger(idx) && idx > index && idx < visibleCount) {
          shiftedPlayed.push([k, idx - 1]);
        }
      }
    }
    for (const [k] of shiftedPlayed) playedPadsInSession.delete(k);
    for (const [, newIdx] of shiftedPlayed) playedPadsInSession.add(padKey(tabId, newIdx));

    // Remap PFL key if pointing to a shifted pad
    if (pflPlayer && pflPlayer.key.startsWith(`${tabId}:`)) {
      const pflIdx = Number(pflPlayer.key.slice(tabId.length + 1));
      if (pflIdx === index) {
        stopPfl();
      } else if (pflIdx > index && pflIdx < visibleCount) {
        pflPlayer.key = padKey(tabId, pflIdx - 1);
      }
    }
  }

  await persistConfig();
  updateOrderUI();
  renderGrid();
  updateStatusBar();
}

function findDuplicatePadIndex(tabId, filePath, excludeIndex = -1) {
  return window.SGHelpers.findDuplicatePadIndex(config?.tabs?.[tabId], filePath, excludeIndex);
}

function findDuplicateYouTubeIndex(tabId, youtubeId, excludeIndex = -1) {
  return window.SGHelpers.findDuplicateYouTubeIndex(config?.tabs?.[tabId], youtubeId, excludeIndex);
}

async function fetchYouTubeTitle(videoId) {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.title) return String(data.title).slice(0, 40);
    }
  } catch {
    // Offline or blocked oEmbed; fallback below
  }
  return `YouTube (${videoId})`;
}

function ensureYouTubeBridge() {
  if (ytBridgeFrame && ytBridgeFrame.contentWindow) {
    return Promise.resolve(ytBridgeFrame);
  }
  if (ytBridgePromise) return ytBridgePromise;

  ytBridgePromise = (async () => {
    const hostUrl = await window.padApi.getYouTubeHostUrl();
    if (!hostUrl) {
      ytBridgePromise = null;
      throw new Error('Servidor local do YouTube indisponível.');
    }
    ytHostOrigin = new URL(hostUrl).origin;

    return await new Promise((resolve, reject) => {
      const iframe = document.createElement('iframe');
      iframe.src = hostUrl;
      iframe.allow = 'autoplay; encrypted-media';
      iframe.style.width = '200px';
      iframe.style.height = '200px';
      iframe.style.border = '0';

      const timer = setTimeout(() => {
        ytBridgePromise = null;
        iframe.remove();
        reject(new Error('Tempo esgotado ao inicializar player do YouTube.'));
      }, 10000);

      iframe.addEventListener('load', () => {
        clearTimeout(timer);
        ytBridgeFrame = iframe;
        resolve(iframe);
      });

      iframe.addEventListener('error', () => {
        clearTimeout(timer);
        ytBridgePromise = null;
        iframe.remove();
        reject(new Error('Falha ao carregar bridge do YouTube.'));
      });

      ytPlayersHostEl.appendChild(iframe);
    });
  })();

  return ytBridgePromise;
}

window.addEventListener('message', (event) => {
  if (!ytHostOrigin || event.origin !== ytHostOrigin) return;
  const data = event.data;
  if (!data || typeof data !== 'object' || !data.type || !data.playerId) return;
  const playerEntry = ytPlayersById.get(data.playerId);
  if (!playerEntry || playerEntry.stopped) return;

  const { tabId, index, fromQueue, padData } = playerEntry;
  const key = padKey(tabId, index);

  if (data.type === 'yt-progress') {
    playerEntry.duration = data.duration || 0;
    playerEntry.currentTime = data.current || 0;
    if (config.activeTab === tabId) {
      updatePlayingCardProgress(index, playerEntry.duration, playerEntry.currentTime);
    }
    const cueOut = config.cuePointsEnabled !== false ? Number(padData?.cueOut || 0) : 0;
    const cueIn = config.cuePointsEnabled !== false ? Number(padData?.cueIn || 0) : 0;
    if (cueOut > 0 && playerEntry.currentTime >= cueOut) {
      if (!fromQueue && padData?.loop) {
        ytBridgeFrame?.contentWindow?.postMessage({ cmd: 'seekTo', playerId: data.playerId, seconds: cueIn }, ytHostOrigin || '*');
      } else {
        releasePlayer(playerEntry);
        activePlayers.delete(key);
        if (fromQueue && queueState.mode && queueState.tabId === tabId) {
          advanceQueue();
        } else {
          renderGrid();
          updateStatusBar();
        }
      }
      return;
    }
    if (fromQueue && config.crossfadeEnabled && queueState.mode && queueState.tabId === tabId && !playerEntry.crossfadeTriggered) {
      const effectiveEnd = cueOut > 0 ? Math.min(playerEntry.duration, cueOut) : playerEntry.duration;
      const cfSec = Number(config.crossfadeSeconds || 3);
      if (effectiveEnd > cfSec + 0.5 && (effectiveEnd - playerEntry.currentTime) <= cfSec) {
        playerEntry.crossfadeTriggered = true;
        fadeOutPad(tabId, index, false, cfSec);
        advanceQueue();
      }
    }
  } else if (data.type === 'yt-ended') {
    ytPlayersById.delete(data.playerId);
    activePlayers.delete(key);
    refreshDuckingVolumes();
    if (fromQueue && queueState.mode && queueState.tabId === tabId && !playerEntry.crossfadeTriggered) {
      advanceQueue();
    } else {
      renderGrid();
      updateStatusBar();
    }
  } else if (data.type === 'yt-error') {
    ytPlayersById.delete(data.playerId);
    activePlayers.delete(key);
    refreshDuckingVolumes();
    console.error('Erro YouTube IFrame:', data.code, padData?.youtubeId);
    const reason =
      data.code === 101 || data.code === 150
        ? 'Este vídeo não permite reprodução embutida fora do YouTube.'
        : `Erro ao reproduzir "${padData?.name || 'YouTube'}" (código ${data.code}).`;
    showToast(reason);
    if (fromQueue && queueState.mode && queueState.tabId === tabId) {
      advanceQueue();
    } else {
      renderGrid();
      updateStatusBar();
    }
  }
});

function getVisiblePadCount() {
  return config?.padCount === MAX_PAD_COUNT ? MAX_PAD_COUNT : DEFAULT_PAD_COUNT;
}

let sharedAudioCtx = null;
let sharedAnalyser = null;
let sharedLimiter = null;
let sharedPanner = null;
let eqBassFilter = null;
let eqMidFilter = null;
let eqTrebleFilter = null;
let vuDataArray = null;
const vuLeds = [];
let vuDisplayLevel = 0;
const normalizedGainCache = new Map(); // normalized filePath -> linear gain factor

function initVuMeter() {
  if (!vuMeterEl) return;
  vuMeterEl.innerHTML = '';
  vuLeds.length = 0;
  const LED_COUNT = 32;
  for (let i = 0; i < LED_COUNT; i++) {
    const led = document.createElement('span');
    led.className = 'vu-led';
    vuMeterEl.appendChild(led);
    vuLeds.push(led);
  }

  const tick = () => {
    let targetLevel = 0;

    if (activePlayers.size > 0) {
      let hasFilePlaying = false;
      let ytMaxVol = 0;

      for (const [, p] of activePlayers.entries()) {
        if (p.type === 'file' && p.audio && !p.audio.paused) {
          hasFilePlaying = true;
        } else if (p.type === 'youtube') {
          ytMaxVol = Math.max(ytMaxVol, p.currentVolume ?? 1);
        }
      }

      if (hasFilePlaying && sharedAnalyser && vuDataArray) {
        sharedAnalyser.getByteTimeDomainData(vuDataArray);
        let peak = 0;
        for (let i = 0; i < vuDataArray.length; i++) {
          const v = Math.abs(vuDataArray[i] - 128) / 128;
          if (v > peak) peak = v;
        }
        targetLevel = Math.min(1, peak * 1.65);
      }

      if (ytMaxVol > 0) {
        const now = performance.now();
        const pulse = 0.42 + 0.28 * Math.sin(now * 0.011) + 0.18 * Math.sin(now * 0.027);
        targetLevel = Math.max(targetLevel, Math.min(1, pulse * ytMaxVol));
      }
    }

    vuDisplayLevel = targetLevel > vuDisplayLevel
      ? vuDisplayLevel * 0.45 + targetLevel * 0.55
      : vuDisplayLevel * 0.82 + targetLevel * 0.18;

    const litCount = Math.round(vuDisplayLevel * vuLeds.length);
    for (let i = 0; i < vuLeds.length; i++) {
      const led = vuLeds[i];
      if (i < litCount) {
        if (i >= 28) led.className = 'vu-led is-red';
        else if (i >= 21) led.className = 'vu-led is-amber';
        else led.className = 'vu-led is-green';
      } else {
        led.className = 'vu-led';
      }
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

async function ensureSharedAudioGraph() {
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioContext();
    sharedLimiter = sharedAudioCtx.createDynamicsCompressor();
    sharedLimiter.threshold.value = -2;
    sharedLimiter.knee.value = 6;
    sharedLimiter.ratio.value = 12;
    sharedLimiter.attack.value = 0.003;
    sharedLimiter.release.value = 0.15;

    eqBassFilter = sharedAudioCtx.createBiquadFilter();
    eqBassFilter.type = 'lowshelf';
    eqBassFilter.frequency.value = 250;

    eqMidFilter = sharedAudioCtx.createBiquadFilter();
    eqMidFilter.type = 'peaking';
    eqMidFilter.frequency.value = 1000;
    eqMidFilter.Q.value = 1;

    eqTrebleFilter = sharedAudioCtx.createBiquadFilter();
    eqTrebleFilter.type = 'highshelf';
    eqTrebleFilter.frequency.value = 4000;

    sharedAnalyser = sharedAudioCtx.createAnalyser();
    sharedAnalyser.fftSize = 256;
    vuDataArray = new Uint8Array(sharedAnalyser.frequencyBinCount);

    sharedPanner = sharedAudioCtx.createStereoPanner();

    sharedLimiter.connect(eqBassFilter);
    eqBassFilter.connect(eqMidFilter);
    eqMidFilter.connect(eqTrebleFilter);
    eqTrebleFilter.connect(sharedPanner);
    sharedPanner.connect(sharedAnalyser);
    sharedAnalyser.connect(sharedAudioCtx.destination);
    applyEqSettings();
    applyMasterPan(config?.masterPan ?? 0, false);
  }
  if (sharedAudioCtx.state === 'suspended') {
    await sharedAudioCtx.resume();
  }
  if (config.outputDeviceId && config.outputDeviceId !== 'default' && typeof sharedAudioCtx.setSinkId === 'function') {
    await sharedAudioCtx.setSinkId(config.outputDeviceId);
  }
}

function applyEqSettings() {
  if (!eqBassFilter || !eqMidFilter || !eqTrebleFilter || !config) return;
  const active = Boolean(config.eqEnabled);
  eqBassFilter.gain.value = active ? Number(config.eqBass || 0) : 0;
  eqMidFilter.gain.value = active ? Number(config.eqMid || 0) : 0;
  eqTrebleFilter.gain.value = active ? Number(config.eqTreble || 0) : 0;
}

function isDuckingSourceTab(tabId) {
  return tabId === 'sfx' || tabId === 'fx' || tabId === 'vinhetas';
}

function isDuckableTargetTab(tabId) {
  return tabId === 'musicas' || tabId === 'trilhas';
}

function getDuckMultiplierForTab(tabId) {
  if (!config?.duckingEnabled || !isDuckableTargetTab(tabId)) return 1;
  for (const [, p] of activePlayers.entries()) {
    if (!p.stopped && isDuckingSourceTab(p.tabId)) {
      return Math.max(0.1, Math.min(1, (config.duckingPercent || 35) / 100));
    }
  }
  return 1;
}

function refreshDuckingVolumes() {
  for (const [, p] of activePlayers.entries()) {
    if (!p.stopped && isDuckableTargetTab(p.tabId)) {
      const base = p.type === 'youtube' ? (p.baseVolume ?? p.currentVolume ?? 1) : (p.baseVolume ?? 1);
      setPlayerVolume(p, base, true);
    }
  }
}

const MAX_NORM_CACHE_SIZE = 50;
const MAX_NORM_FILE_BYTES = 50 * 1024 * 1024;

function setNormalizedCache(key, gain) {
  if (normalizedGainCache.has(key)) {
    normalizedGainCache.delete(key);
  } else if (normalizedGainCache.size >= MAX_NORM_CACHE_SIZE) {
    const oldestKey = normalizedGainCache.keys().next().value;
    normalizedGainCache.delete(oldestKey);
  }
  normalizedGainCache.set(key, gain);
}

async function connectAudioToVu(audio, playerEntry) {
  try {
    await ensureSharedAudioGraph();
    const gainNode = sharedAudioCtx.createGain();
    const source = sharedAudioCtx.createMediaElementSource(audio);
    source.connect(gainNode);
    gainNode.connect(sharedLimiter);
    playerEntry.sourceNode = source;
    playerEntry.gainNode = gainNode;
    audio.volume = 1;
    setPlayerVolume(playerEntry, playerEntry.baseVolume);
    return true;
  } catch (err) {
    console.warn('VU meter / GainNode fallback sem Web Audio:', err);
    return false;
  }
}

async function computeTrackNormalizationGain(fileUrl, filePath) {
  const cacheKey = normalizeFilePath(filePath || fileUrl);
  if (normalizedGainCache.has(cacheKey)) {
    const val = normalizedGainCache.get(cacheKey);
    setNormalizedCache(cacheKey, val);
    return val;
  }

  try {
    await ensureSharedAudioGraph();
    const response = await fetch(fileUrl);
    if (!response.ok) return 1;
    const contentLen = Number(response.headers.get('content-length') || 0);
    if (contentLen > MAX_NORM_FILE_BYTES) {
      setNormalizedCache(cacheKey, 1);
      return 1;
    }
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_NORM_FILE_BYTES) {
      setNormalizedCache(cacheKey, 1);
      return 1;
    }
    const audioBuffer = await sharedAudioCtx.decodeAudioData(arrayBuffer);

    const channels = audioBuffer.numberOfChannels;
    const length = audioBuffer.length;
    const step = 64;
    let sumSq = 0;
    let count = 0;

    for (let ch = 0; ch < channels; ch++) {
      const data = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i += step) {
        const sample = data[i];
        const abs = sample < 0 ? -sample : sample;
        if (abs > 0.005) {
          sumSq += sample * sample;
          count++;
        }
      }
    }

    if (count === 0) {
      setNormalizedCache(cacheKey, 1);
      return 1;
    }

    const rms = Math.sqrt(sumSq / count);
    const TARGET_RMS = 0.16;
    const gain = Math.max(0.35, Math.min(2.8, TARGET_RMS / Math.max(rms, 0.01)));
    setNormalizedCache(cacheKey, gain);
    return gain;
  } catch (err) {
    console.warn('Não foi possível analisar ganho da faixa:', err);
    return 1;
  }
}

function seekPadToRatio(tabId, index, ratio) {
  const player = activePlayers.get(padKey(tabId, index));
  if (!player) return;
  const clamped = Math.max(0, Math.min(1, ratio));

  if (player.type === 'file' && player.audio) {
    const duration = player.audio.duration || 0;
    if (duration > 0) {
      const targetTime = clamped * duration;
      player.audio.currentTime = targetTime;
      updatePlayingCardProgress(index, duration, targetTime);
    }
  } else if (player.type === 'youtube') {
    const duration = player.duration || 0;
    if (duration > 0) {
      const targetTime = clamped * duration;
      player.currentTime = targetTime;
      if (ytBridgeFrame?.contentWindow && player.playerId) {
        ytBridgeFrame.contentWindow.postMessage(
          { cmd: 'seekTo', playerId: player.playerId, seconds: targetTime },
          ytHostOrigin || '*'
        );
      }
      updatePlayingCardProgress(index, duration, targetTime);
    }
  }
}

function applyTheme(theme) {
  document.body.dataset.theme = theme || 'dark';
}

const midiController = window.SGMidi.createMidiController({
  getConfig: () => config,
  getVisiblePadCount,
  onTriggerPad: (tabId, idx) => {
    if (activePlayers.has(padKey(tabId, idx))) {
      stopPad(tabId, idx, true);
    } else if (queueState.continuous) {
      startQueueFromPad(tabId, idx);
    } else {
      cancelQueue();
      playPad(tabId, idx);
    }
  },
  onMasterVolumePercent: (pct) => {
    masterVolumeEl.value = String(pct);
    masterVolumeEl.dispatchEvent(new Event('input'));
  },
  onStatusText: (text) => {
    if (midiStatusEl) midiStatusEl.textContent = text;
  }
});

async function syncMidiState() {
  await midiController.syncMidiState();
}

function initMediaSessionKeys() {
  window.SGMidi.initMediaSessionKeys({
    onNext: () => stepTrack(1),
    onPrevious: () => stepTrack(-1),
    onStop: () => stopAll()
  });
}

function updateLiveLockUI() {
  const locked = Boolean(config?.liveLock);
  document.body.classList.toggle('is-live-locked', locked);
  btnLiveLock.classList.toggle('is-locked', locked);
  btnLiveLock.textContent = locked ? '🔒' : '🔓';
  btnLiveLock.setAttribute('aria-pressed', String(locked));
  btnLiveLock.title = locked
    ? 'Bloqueio ao Vivo ATIVO (clique para desbloquear edição/arraste)'
    : 'Ativar Modo Bloqueio ao Vivo (impede editar, arrastar ou remover por acidente)';
}

function initLiveClock() {
  if (!liveClockEl) return;
  const update = () => {
    liveClockEl.textContent = new Date().toLocaleTimeString('pt-BR', { hour12: false });
  };
  update();
  setInterval(update, 1000);
}

function stopPfl() {
  if (!pflPlayer) return;
  try {
    pflPlayer.audio.pause();
    pflPlayer.audio.removeAttribute('src');
    pflPlayer.audio.load();
  } catch {
    // Ignore PFL teardown errors
  }
  pflPlayer = null;
}

async function isOutputDeviceConnected(deviceId) {
  if (!deviceId || deviceId === 'default') return false;
  if (!navigator.mediaDevices?.enumerateDevices) return true;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.some((d) => d.kind === 'audiooutput' && d.deviceId === deviceId);
  } catch {
    return true;
  }
}

async function togglePflPad(tabId, index) {
  if (config.pflEnabled === false) {
    showToast('Pré-escuta (PFL) está desativada nas Configurações.');
    return;
  }

  const key = padKey(tabId, index);
  if (pflPlayer && pflPlayer.key === key) {
    stopPfl();
    renderGrid();
    return;
  }
  stopPfl();

  const padData = config.tabs[tabId]?.[index];
  if (!padData) return;
  if (padData.sourceType === 'youtube' || padData.youtubeId) {
    showToast('Pré-escuta no fone (PFL) está disponível apenas para arquivos locais.');
    return;
  }

  const strict = config.pflStrictIsolation !== false;
  if (strict) {
    if (!config.pflDeviceId || config.pflDeviceId === 'default') {
      showToast('PFL bloqueado: selecione uma saída exclusiva para o fone nas Configurações para não vazar na saída principal.');
      return;
    }
    if (config.pflDeviceId === config.outputDeviceId) {
      showToast('PFL bloqueado: a saída do fone não pode ser igual à saída principal.');
      return;
    }
    const connected = await isOutputDeviceConnected(config.pflDeviceId);
    if (!connected) {
      showToast('PFL bloqueado: o dispositivo de fone selecionado não está conectado.');
      return;
    }
  }

  const audio = new Audio(padData.fileUrl);
  audio.volume = Math.max(0, Math.min(1, config.pflVolume ?? 0.85));
  if (config.pflDeviceId && config.pflDeviceId !== 'default') {
    if (typeof audio.setSinkId !== 'function') {
      if (strict) {
        showToast('PFL bloqueado: roteamento de saída secundária indisponível neste ambiente.');
        return;
      }
    } else {
      try {
        await audio.setSinkId(config.pflDeviceId);
      } catch (err) {
        console.warn('Erro ao definir saída PFL:', err);
        if (strict) {
          showToast('Não foi possível isolar a saída do fone. PFL cancelado para evitar vazamento.');
          return;
        }
      }
    }
  }

  audio.addEventListener('ended', () => {
    if (pflPlayer?.key === key) {
      pflPlayer = null;
      renderGrid();
    }
  });
  audio.addEventListener('error', () => {
    if (pflPlayer?.key === key) {
      pflPlayer = null;
      renderGrid();
    }
    showToast('Não foi possível abrir a pré-escuta deste arquivo.');
  });

  pflPlayer = { key, audio };
  try {
    await audio.play();
  } catch {
    stopPfl();
  }
  renderGrid();
}

function updatePauseUI() {
  let anyPaused = false;
  for (const [, p] of activePlayers.entries()) {
    if (p.paused) {
      anyPaused = true;
      break;
    }
  }
  btnPauseAll.classList.toggle('is-paused', anyPaused);
}

async function togglePausePad(tabId, index) {
  const player = activePlayers.get(padKey(tabId, index));
  if (!player) return;

  if (player.paused) {
    player.paused = false;
    if (player.type === 'youtube') {
      ytBridgeFrame?.contentWindow?.postMessage({ cmd: 'resume', playerId: player.playerId }, ytHostOrigin || '*');
    } else if (player.audio) {
      await player.audio.play();
    }
  } else {
    player.paused = true;
    if (player.type === 'youtube') {
      ytBridgeFrame?.contentWindow?.postMessage({ cmd: 'pause', playerId: player.playerId }, ytHostOrigin || '*');
    } else if (player.audio) {
      player.audio.pause();
    }
  }
  updatePauseUI();
  renderGrid();
}

async function togglePauseAll() {
  if (activePlayers.size === 0) return;
  let anyPlaying = false;
  for (const [, p] of activePlayers.entries()) {
    if (!p.paused) {
      anyPlaying = true;
      break;
    }
  }
  for (const [, p] of activePlayers.entries()) {
    if (anyPlaying && !p.paused) {
      await togglePausePad(p.tabId, p.index);
    } else if (!anyPlaying && p.paused) {
      await togglePausePad(p.tabId, p.index);
    }
  }
}

function updateGridSizeUI() {
  const count = getVisiblePadCount();
  btnGridSize.textContent = count === MAX_PAD_COUNT ? '⊞ 70 (10×7)' : '⊞ 35 (7×5)';
}

function getCurrentPlaylistDisplayName() {
  const activeTab = config?.activeTab || 'musicas';
  const custom = (config?.playlistNames?.[activeTab] || '').trim();
  if (custom) return custom;
  return TAB_CATALOG.find((t) => t.id === activeTab)?.label || 'Músicas';
}

function updatePlaylistNameUI() {
  if (!config) return;
  playlistNameInput.value = config.playlistNames?.[config.activeTab] || '';
  const firstOpt = savedPlaylistsSelect?.querySelector('option[value=""]');
  if (firstOpt) {
    firstOpt.textContent = getCurrentPlaylistDisplayName();
  }
}

async function refreshSavedPlaylistsSelect() {
  try {
    const list = await window.padApi.listSavedPlaylists();
    const activeName = getCurrentPlaylistDisplayName();
    savedPlaylistsSelect.innerHTML = '';

    const matchedItem = list.find(
      (item) => item.playlistName.trim().toLowerCase() === activeName.toLowerCase()
    );

    if (!matchedItem) {
      const currentOpt = document.createElement('option');
      currentOpt.value = '';
      currentOpt.textContent = activeName.toUpperCase();
      savedPlaylistsSelect.appendChild(currentOpt);
    }

    for (const item of list) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${item.playlistName.toUpperCase()} (${item.count})`;
      savedPlaylistsSelect.appendChild(opt);
    }

    savedPlaylistsSelect.value = matchedItem ? matchedItem.id : '';
    if (btnDeleteProfile) {
      btnDeleteProfile.disabled = !matchedItem;
    }
  } catch (err) {
    console.warn('Erro ao listar playlists salvas:', err);
  }
}

async function applyLoadedPlaylistToActiveTab(res) {
  stopAll();
  const tabId = config.activeTab;
  config.tabs[tabId] = res.pads;
  config.padCount = res.padCount;
  if (!config.playlistNames) config.playlistNames = {};
  config.playlistNames[tabId] = String(res.playlistName || '').trim();
  customOrders.set(tabId, res.order || []);
  await persistConfig();
  updatePlaylistNameUI();
  await refreshSavedPlaylistsSelect();
  updateGridSizeUI();
  updateOrderUI();
  renderGrid();
  updateStatusBar();

  const total = res.pads.filter(Boolean).length;
  const missingCount = res.pads.filter((p) => p && p.missing).length;
  const label = res.playlistName ? `"${res.playlistName}"` : 'Playlist';
  if (missingCount > 0) {
    showToast(`${label} carregada (${total} músicas, ${missingCount} arquivo(s) não encontrado(s) no PC).`);
  } else {
    showToast(`${label} carregada com ${total} música(s)!`);
  }
}

function getNextQueuePadIndex(tabId) {
  if (!queueState.mode || queueState.tabId !== tabId || !Array.isArray(queueState.items) || queueState.items.length === 0) {
    return -1;
  }
  const nextCursor = queueState.cursor + 1;
  if (nextCursor < queueState.items.length) {
    return queueState.items[nextCursor];
  }
  if ((queueState.repeat || queueState.continuous) && queueState.mode !== 'shuffle') {
    return queueState.items[0];
  }
  return -1;
}

function getOrderList(tabId) {
  if (!customOrders.has(tabId)) customOrders.set(tabId, []);
  return customOrders.get(tabId);
}

async function persistConfig() {
  if (!config) return;
  config.customOrders = Object.fromEntries(customOrders.entries());
  config.continuousPlay = Boolean(queueState.continuous);
  config = await window.padApi.saveConfig(config);
}

function schedulePersistConfig(delayMs = 350) {
  if (persistDebounceTimer) clearTimeout(persistDebounceTimer);
  persistDebounceTimer = setTimeout(() => {
    persistDebounceTimer = null;
    persistConfig();
  }, delayMs);
}

function isOnline() {
  return navigator.onLine !== false;
}

function updateConnectionStatus() {
  const online = isOnline();
  connectionStatusEl.textContent = online ? 'Online' : 'Offline';
  connectionStatusWrapEl.classList.toggle('is-offline', !online);
}

function updateOrderUI() {
  const order = getOrderList(config.activeTab);
  orderCountEl.textContent = String(order.length);
  orderCountEl.classList.toggle('is-empty', order.length === 0);
  btnPlayOrder.classList.toggle('is-active', queueState.mode === 'order');
  btnPlayAll.classList.toggle('is-active', queueState.mode === 'all');
  btnPlayShuffle.classList.toggle('is-active', queueState.mode === 'shuffle');
}

function updateStatusBar() {
  if (queueState.mode && queueState.cursor >= 0 && queueState.cursor < queueState.items.length) {
    const currentIdx = queueState.items[queueState.cursor];
    const currentPad = config.tabs[queueState.tabId]?.[currentIdx];
    const modeLabel =
      queueState.mode === 'order'
        ? 'Ordem Personalizada'
        : queueState.mode === 'shuffle'
          ? 'Ordem Aleatória'
          : 'Tocar Todos';
    const nextCursor = queueState.cursor + 1;
    let nextText = (queueState.repeat || queueState.continuous) ? ' • Próxima: reinicia lista' : ' • Última da lista';
    if (nextCursor < queueState.items.length) {
      const nextIdx = queueState.items[nextCursor];
      const nextPad = config.tabs[queueState.tabId]?.[nextIdx];
      nextText = ` • Próxima: Pad ${String(nextIdx + 1).padStart(2, '0')} (${nextPad?.name || ''})`;
    }
    playbackStatusEl.textContent = `${modeLabel}: tocando Pad ${String(currentIdx + 1).padStart(2, '0')} (${currentPad?.name || ''})${nextText}`;
    return;
  }

  if (activePlayers.size > 0) {
    playbackStatusEl.textContent = `Reproduzindo ${activePlayers.size} áudio(s) • Esc para parar tudo`;
    return;
  }

  playbackStatusEl.textContent = 'Pronto • Clique esquerdo para tocar/adicionar • Clique direito para definir ordem (#1, #2...)';
}

function renderTabs() {
  tabsListEl.innerHTML = '';
  for (const tab of TAB_CATALOG) {
    if (!config.enabledTabs[tab.id]) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tab-btn${config.activeTab === tab.id ? ' active' : ''}`;
    btn.textContent = tab.label;
    btn.addEventListener('click', async () => {
      config.activeTab = tab.id;
      await persistConfig();
      updatePlaylistNameUI();
      await refreshSavedPlaylistsSelect();
      renderTabs();
      renderGrid();
      updateOrderUI();
      updateStatusBar();
    });
    tabsListEl.appendChild(btn);
  }
}

function renderGrid() {
  const tabId = config.activeTab;
  const pads = config.tabs[tabId] || [];
  const order = getOrderList(tabId);
  const visibleCount = getVisiblePadCount();
  const cols = visibleCount === MAX_PAD_COUNT ? 10 : 7;
  const rows = visibleCount === MAX_PAD_COUNT ? 7 : 5;
  const searchQuery = gridSearchInput.value.trim().toLowerCase();
  const nextQueueIdx = getNextQueuePadIndex(tabId);

  padGridEl.style.setProperty('--grid-cols', String(cols));
  padGridEl.style.setProperty('--grid-rows', String(rows));
  padGridEl.classList.toggle('is-compact', visibleCount === MAX_PAD_COUNT);

  padGridEl.innerHTML = '';
  for (let i = 0; i < visibleCount; i++) {
    const padData = pads[i];
    const key = padKey(tabId, i);
    const player = activePlayers.get(key);
    const orderPos = order.indexOf(i);

    const isYouTube = Boolean(padData && (padData.sourceType === 'youtube' || padData.youtubeId));
    const isOfflineYouTube = isYouTube && !isOnline();
    const isNextInQueue = i === nextQueueIdx && Boolean(padData);

    const card = document.createElement('div');
    card.className = 'pad';
    if (!padData) card.classList.add('is-empty');
    if (player && !player.paused) card.classList.add('is-playing');
    if (player && player.paused) card.classList.add('is-paused');
    if (padData?.missing) card.classList.add('is-missing');
    if (isNextInQueue) card.classList.add('is-next-in-queue');
    if (searchQuery) {
      const matched = padData && String(padData.name || '').toLowerCase().includes(searchQuery);
      card.classList.add(matched ? 'is-search-match' : 'is-search-dimmed');
    }
    if (isOfflineYouTube) {
      card.classList.add('is-offline-yt');
      card.title = 'Offline — conecte-se à internet para reproduzir este link do YouTube';
    }

    if (padData && !isOfflineYouTube) {
      const bg = padData.color || DEFAULT_COLORS[tabId] || '#2563eb';
      card.style.background = player
        ? `linear-gradient(135deg, ${bg}, #d97706)`
        : `linear-gradient(180deg, ${bg}cc, ${bg}66)`;
      if (!player) card.style.borderLeft = `3px solid ${bg}`;
    }

    const top = document.createElement('div');
    top.className = 'pad-top';

    const numGroup = document.createElement('div');
    numGroup.className = 'pad-num-group';

    const numEl = document.createElement('span');
    numEl.className = 'pad-num';
    numEl.textContent = String(i + 1).padStart(2, '0');
    numGroup.appendChild(numEl);

    if (config.keyboardShortcuts !== false && i < PAD_SHORTCUT_KEYS.length) {
      const keyEl = document.createElement('span');
      keyEl.className = 'pad-key-hint';
      keyEl.textContent = PAD_SHORTCUT_KEYS[i];
      keyEl.title = `Atalho: tecla ${PAD_SHORTCUT_KEYS[i]}`;
      numGroup.appendChild(keyEl);
    }

    if (isNextInQueue) {
      const nextBadge = document.createElement('span');
      nextBadge.className = 'pad-next-badge';
      nextBadge.textContent = 'PRÓX.';
      nextBadge.title = 'Próxima música da fila';
      numGroup.appendChild(nextBadge);
    }

    if (padData && playedPadsInSession.has(key) && !player) {
      const playedEl = document.createElement('span');
      playedEl.className = 'pad-played-tag';
      playedEl.textContent = '✓';
      playedEl.title = 'Já tocada nesta sessão';
      numGroup.appendChild(playedEl);
    }

    if (orderPos !== -1) {
      const badge = document.createElement('span');
      badge.className = 'pad-order-badge';
      badge.textContent = `#${orderPos + 1}`;
      badge.title = `Música ${orderPos + 1} na ordem`;
      numGroup.appendChild(badge);
    }

    const actions = document.createElement('div');
    actions.className = 'pad-actions';

    if (player) {
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.className = 'pad-mini-btn';
      pauseBtn.textContent = player.paused ? '▶' : '⏸';
      pauseBtn.title = player.paused ? 'Retomar música' : 'Pausar música';
      pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePausePad(tabId, i);
      });

      const stopBtn = document.createElement('button');
      stopBtn.type = 'button';
      stopBtn.className = 'pad-mini-btn';
      stopBtn.textContent = '■';
      stopBtn.title = 'Parar este quadrado';
      stopBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        stopPad(tabId, i, true);
      });

      const fadeBtn = document.createElement('button');
      fadeBtn.type = 'button';
      fadeBtn.className = 'pad-mini-btn';
      fadeBtn.textContent = '↘';
      fadeBtn.title = 'Fade out';
      fadeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fadeOutPad(tabId, i, true);
      });

      actions.append(pauseBtn, stopBtn, fadeBtn);
    }

    if (padData && config.pflEnabled !== false) {
      const pflBtn = document.createElement('button');
      pflBtn.type = 'button';
      const isPflActive = pflPlayer?.key === key;
      pflBtn.className = `pad-mini-btn pad-hover-btn pad-pfl-btn${isPflActive ? ' is-pfl-active' : ''}`;
      pflBtn.textContent = '🎧';
      pflBtn.title = 'Pré-escuta no fone (PFL) • ou Alt + Clique';
      pflBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePflPad(tabId, i);
      });
      actions.appendChild(pflBtn);
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'pad-mini-btn pad-hover-btn pad-edit-btn';
    editBtn.textContent = '✎';
    editBtn.title = padData ? 'Editar música, cor ou volume' : 'Configurar arquivo ou link do YouTube';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (config.liveLock) {
        showToast('Modo Bloqueio ao Vivo ativo. Desbloqueie no cadeado para editar.');
        return;
      }
      openPadEditor(tabId, i);
    });
    actions.appendChild(editBtn);

    if (padData) {
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'pad-mini-btn pad-hover-btn pad-remove-btn';
      removeBtn.textContent = '✕';
      removeBtn.title = 'Remover música deste quadrado';
      removeBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (config.liveLock) {
          showToast('Modo Bloqueio ao Vivo ativo. Desbloqueie no cadeado para remover.');
          return;
        }
        await removePadAt(tabId, i);
      });
      actions.appendChild(removeBtn);
    }

    top.append(numGroup, actions);

    const middle = document.createElement('div');
    middle.className = 'pad-middle';
    if (player) {
      const wrap = document.createElement('div');
      wrap.className = 'pad-progress-wrap';
      const bar = document.createElement('div');
      bar.className = 'pad-progress-bar';
      let duration = 0;
      let current = 0;
      if (player.type === 'file' && player.audio) {
        duration = player.audio.duration || 0;
        current = player.audio.currentTime || 0;
      } else if (player.type === 'youtube') {
        duration = player.duration || 0;
        current = player.currentTime || 0;
      }
      bar.style.width = duration > 0 ? `${(current / duration) * 100}%` : '0%';
      wrap.appendChild(bar);
      wrap.title = 'Clique na barra para escolher o ponto da música';
      wrap.addEventListener('click', (e) => {
        e.stopPropagation();
        const rect = wrap.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = (e.clientX - rect.left) / rect.width;
        seekPadToRatio(tabId, i, ratio);
      });

      const timeEl = document.createElement('span');
      timeEl.className = 'pad-time';
      timeEl.textContent = duration > 0 ? `-${formatTime(duration - current)}` : (player.type === 'youtube' ? 'YT' : '0:00');

      middle.append(wrap, timeEl);
    }

    const bottom = document.createElement('div');
    bottom.className = 'pad-bottom';

    if (!padData) {
      const titleEl = document.createElement('div');
      titleEl.className = 'pad-title';
      titleEl.textContent = '';
      bottom.appendChild(titleEl);
    } else if (padData.missing) {
      const titleEl = document.createElement('div');
      titleEl.className = 'pad-title';
      titleEl.textContent = `⚠ Arquivo não encontrado: ${padData.name}`;
      bottom.appendChild(titleEl);
    } else {
      const { artist, title } = parseArtistAndTitle(padData.name);
      if (artist && title) {
        const stack = document.createElement('div');
        stack.className = 'pad-text-stack';
        const boldFocus = config.boldFocus === 'title' ? 'title' : 'artist';

        const artistEl = document.createElement('div');
        artistEl.className = `pad-artist${boldFocus === 'artist' ? ' is-bold' : ''}`;
        artistEl.textContent = artist;

        const songEl = document.createElement('div');
        songEl.className = `pad-song${boldFocus === 'title' ? ' is-bold' : ''}`;
        songEl.textContent = title;

        stack.append(artistEl, songEl);
        bottom.appendChild(stack);
      } else {
        const titleEl = document.createElement('div');
        titleEl.className = 'pad-title';
        titleEl.textContent = padData.name;
        bottom.appendChild(titleEl);
      }
    }

    if (padData?.loop) {
      const loopEl = document.createElement('span');
      loopEl.className = 'pad-loop-tag';
      loopEl.textContent = '↻';
      loopEl.title = 'Loop ativo';
      bottom.appendChild(loopEl);
    }

    card.append(top, middle, bottom);

    // Left click: pick file if empty, Alt+click for PFL, play/stop if filled
    card.addEventListener('click', async (e) => {
      if (!padData) {
        if (config.liveLock) {
          showToast('Modo Bloqueio ao Vivo ativo. Desbloqueie no cadeado para adicionar.');
          return;
        }
        await assignAudioToPad(tabId, i);
        return;
      }
      if (e.altKey) {
        await togglePflPad(tabId, i);
        return;
      }
      if (player) {
        stopPad(tabId, i, true);
      } else if (queueState.continuous) {
        await startQueueFromPad(tabId, i);
      } else {
        cancelQueue();
        await playPad(tabId, i);
      }
    });

    // Right click: toggle in custom play order (#1, #2, #3...)
    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!padData) {
        showToast('Adicione uma música neste quadrado antes de definir a ordem.');
        return;
      }
      togglePadOrder(tabId, i);
    });

    // Drag and drop: reorder pads inside grid OR drop files/YouTube links from outside
    if (padData && !config.liveLock) {
      card.draggable = true;
      card.addEventListener('dragstart', (e) => {
        draggedPadIndex = i;
        card.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('application/x-soundgrid-pad', String(i));
        }
      });
      card.addEventListener('dragend', () => {
        draggedPadIndex = null;
        card.classList.remove('is-dragging');
        padGridEl.querySelectorAll('.pad.is-drag-over').forEach((el) => el.classList.remove('is-drag-over'));
      });
    }

    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = draggedPadIndex !== null ? 'move' : 'copy';
      }
      card.classList.add('is-drag-over');
    });
    card.addEventListener('dragleave', () => {
      card.classList.remove('is-drag-over');
    });
    card.addEventListener('drop', async (e) => {
      e.preventDefault();
      card.classList.remove('is-drag-over');
      if (config.liveLock) {
        showToast('Modo Bloqueio ao Vivo ativo. Desbloqueie no cadeado para alterar a grade.');
        return;
      }

      const padIndexRaw = e.dataTransfer?.getData('application/x-soundgrid-pad');
      const fromIndex = padIndexRaw !== '' && padIndexRaw != null ? Number(padIndexRaw) : draggedPadIndex;
      if (Number.isInteger(fromIndex) && fromIndex >= 0) {
        draggedPadIndex = null;
        if (fromIndex !== i) {
          await movePadInGrid(tabId, fromIndex, i);
        }
        return;
      }

      const files = Array.from(e.dataTransfer?.files || []);
      const visibleCount = getVisiblePadCount();

      if (files.length === 0) {
        const droppedText = e.dataTransfer?.getData('text/uri-list') || e.dataTransfer?.getData('text/plain') || '';
        const ytId = extractYouTubeVideoId(droppedText);
        if (ytId) {
          const dupIndex = findDuplicateYouTubeIndex(tabId, ytId);
          if (dupIndex !== -1) {
            showToast(`Este vídeo do YouTube já está adicionado no Pad ${String(dupIndex + 1).padStart(2, '0')}.`);
            return;
          }
          const title = await fetchYouTubeTitle(ytId);
          config.tabs[tabId][i] = {
            sourceType: 'youtube',
            youtubeId: ytId,
            youtubeUrl: `https://www.youtube.com/watch?v=${ytId}`,
            name: title,
            color: getDefaultNewPadColor(tabId, i),
            volume: 1,
            loop: false
          };
          await persistConfig();
          renderGrid();
          showToast('Link do YouTube adicionado!');
        }
        return;
      }

      let targetIndex = i;
      let addedCount = 0;
      for (const file of files) {
        if (targetIndex >= visibleCount) break;
        const meta = await window.padApi.getDroppedFileInfo(file);
        if (meta && !meta.missing) {
          const dupIndex = findDuplicatePadIndex(tabId, meta.filePath);
          if (dupIndex !== -1) {
            showToast(`A música "${meta.defaultName}" já está adicionada no Pad ${String(dupIndex + 1).padStart(2, '0')}.`);
            continue;
          }
          config.tabs[tabId][targetIndex] = {
            sourceType: 'file',
            filePath: meta.filePath,
            fileUrl: meta.fileUrl,
            name: meta.defaultName,
            color: getDefaultNewPadColor(tabId, targetIndex),
            volume: 1,
            loop: false
          };
          targetIndex++;
          addedCount++;
        }
      }
      if (addedCount > 0) {
        await persistConfig();
        renderGrid();
        showToast('Música(s) adicionada(s)!');
      }
    });

    padGridEl.appendChild(card);
  }
}

async function movePadInGrid(tabId, fromIndex, toIndex) {
  const pads = config.tabs[tabId];
  if (!pads || fromIndex === toIndex) return;

  const temp = pads[fromIndex];
  pads[fromIndex] = pads[toIndex];
  pads[toIndex] = temp;

  const order = getOrderList(tabId);
  for (let idx = 0; idx < order.length; idx++) {
    if (order[idx] === fromIndex) order[idx] = toIndex;
    else if (order[idx] === toIndex) order[idx] = fromIndex;
  }

  if (queueState.tabId === tabId && Array.isArray(queueState.items)) {
    for (let idx = 0; idx < queueState.items.length; idx++) {
      if (queueState.items[idx] === fromIndex) queueState.items[idx] = toIndex;
      else if (queueState.items[idx] === toIndex) queueState.items[idx] = fromIndex;
    }
  }

  const fromKey = padKey(tabId, fromIndex);
  const toKey = padKey(tabId, toIndex);
  const fromPlayer = activePlayers.get(fromKey);
  const toPlayer = activePlayers.get(toKey);
  if (fromPlayer || toPlayer) {
    activePlayers.delete(fromKey);
    activePlayers.delete(toKey);
    if (fromPlayer) {
      fromPlayer.index = toIndex;
      activePlayers.set(toKey, fromPlayer);
    }
    if (toPlayer) {
      toPlayer.index = fromIndex;
      activePlayers.set(fromKey, toPlayer);
    }
  }

  await persistConfig();
  updateOrderUI();
  renderGrid();
  updateStatusBar();
}

async function assignAudioToPad(tabId, startIndex) {
  const picked = await window.padApi.pickAudioFile({ multi: true });
  if (!picked) return;
  const metas = Array.isArray(picked) ? picked : [picked];
  const visibleCount = getVisiblePadCount();

  let targetIndex = startIndex;
  let addedCount = 0;
  let skippedFull = 0;

  for (const meta of metas) {
    if (!meta) continue;
    const dupIndex = findDuplicatePadIndex(tabId, meta.filePath);
    if (dupIndex !== -1) {
      showToast(`A música "${meta.defaultName}" já está adicionada no Pad ${String(dupIndex + 1).padStart(2, '0')}.`);
      continue;
    }

    while (targetIndex < visibleCount && config.tabs[tabId][targetIndex]) {
      targetIndex++;
    }
    if (targetIndex >= visibleCount) {
      skippedFull++;
      continue;
    }

    config.tabs[tabId][targetIndex] = {
      sourceType: 'file',
      filePath: meta.filePath,
      fileUrl: meta.fileUrl,
      name: meta.defaultName,
      color: getDefaultNewPadColor(tabId, targetIndex),
      volume: 1,
      loop: false
    };
    targetIndex++;
    addedCount++;
  }

  if (addedCount > 0) {
    await persistConfig();
    renderGrid();
    if (addedCount > 1) {
      showToast(`${addedCount} músicas adicionadas em sequência!`);
    }
  }
  if (skippedFull > 0) {
    showToast(`${skippedFull} música(s) não couberam na grade atual.`);
  }
}

function togglePadOrder(tabId, index) {
  const order = getOrderList(tabId);
  const existingPos = order.indexOf(index);
  if (existingPos === -1) {
    order.push(index);
    showToast(`Pad ${String(index + 1).padStart(2, '0')} definido como #${order.length} na ordem.`);
  } else {
    order.splice(existingPos, 1);
    showToast(`Pad ${String(index + 1).padStart(2, '0')} removido da ordem.`);
  }
  schedulePersistConfig(150);
  updateOrderUI();
  renderGrid();
}

function cancelQueue() {
  queueState.mode = null;
  queueState.tabId = null;
  queueState.items = [];
  queueState.cursor = -1;
  updateOrderUI();
  updateStatusBar();
}

function updateContinuousPlayUI() {
  const active = Boolean(queueState.continuous);
  btnPlayAll.classList.toggle('is-continuous', active);
  iconPlayNormal.classList.toggle('is-hidden', active);
  iconPlayContinuous.classList.toggle('is-hidden', !active);
  btnPlayAll.title = active
    ? 'Modo contínuo ATIVO: toca uma faixa após a outra continuamente (clique direito para desativar)'
    : 'Tocar todos em sequência (clique direito: ativar modo contínuo)';
}

async function playPad(tabId, index, fromQueue = false) {
  const padData = config.tabs[tabId]?.[index];
  if (!padData) return;

  if (!fromQueue && config.singleTrackOnMusicTabs && (tabId === 'musicas' || tabId === 'trilhas')) {
    for (const [k, p] of activePlayers.entries()) {
      if (p.tabId === tabId && k !== padKey(tabId, index)) {
        fadeOutPad(p.tabId, p.index, false);
      }
    }
  }

  const key = padKey(tabId, index);
  const myToken = ++globalPlayGeneration;
  const startGlobalGen = globalPlayGeneration;
  padPlayTokens.set(key, myToken);

  if (activePlayers.has(key)) {
    stopPad(tabId, index, false);
    padPlayTokens.set(key, myToken);
  }

  if (padData.sourceType === 'youtube' || padData.youtubeId) {
    await playYouTubePad(tabId, index, padData, fromQueue, myToken);
    return;
  }

  const initialVol = Math.max(0, Math.min(1, config.masterVolume * (padData.volume ?? 1)));
  const audio = new Audio(padData.fileUrl);
  audio.loop = !fromQueue && Boolean(padData.loop);
  audio.volume = initialVol;

  if (config.outputDeviceId && config.outputDeviceId !== 'default' && typeof audio.setSinkId === 'function') {
    try {
      await audio.setSinkId(config.outputDeviceId);
    } catch (err) {
      console.warn('Não foi possível aplicar dispositivo de saída:', err);
    }
  }

  if (padPlayTokens.get(key) !== myToken || startGlobalGen < globalPlayGeneration - 1000) {
    audio.removeAttribute('src');
    audio.load();
    return;
  }

  const cachedNorm = normalizedGainCache.get(normalizeFilePath(padData.filePath || padData.fileUrl));
  const playerEntry = {
    type: 'file',
    audio,
    padData,
    sourceNode: null,
    gainNode: null,
    baseVolume: initialVol,
    fadeMultiplier: 1,
    normGain: cachedNorm ?? 1,
    tabId,
    index,
    fadeTimer: null,
    stopped: false
  };
  activePlayers.set(key, playerEntry);

  const cueIn = config.cuePointsEnabled !== false ? Number(padData.cueIn || 0) : 0;
  const cueOut = config.cuePointsEnabled !== false ? Number(padData.cueOut || 0) : 0;

  if (cueIn > 0) {
    audio.addEventListener('loadedmetadata', () => {
      if (!playerEntry.stopped && cueIn < (audio.duration || Infinity)) {
        audio.currentTime = cueIn;
      }
    }, { once: true });
  }

  audio.addEventListener('timeupdate', () => {
    if (playerEntry.stopped) return;
    if (config.activeTab === tabId) updatePlayingCardProgress(index, audio.duration, audio.currentTime);

    if (cueOut > 0 && audio.currentTime >= cueOut) {
      if (!fromQueue && padData.loop) {
        audio.currentTime = cueIn || 0;
        return;
      }
      releasePlayer(playerEntry);
      activePlayers.delete(key);
      refreshDuckingVolumes();
      if (fromQueue && queueState.mode && queueState.tabId === tabId && !playerEntry.crossfadeTriggered) {
        advanceQueue();
      } else {
        renderGrid();
        updateStatusBar();
      }
      return;
    }

    if (fromQueue && config.crossfadeEnabled && queueState.mode && queueState.tabId === tabId && !playerEntry.crossfadeTriggered) {
      const duration = audio.duration || 0;
      const effectiveEnd = cueOut > 0 ? Math.min(duration, cueOut) : duration;
      const cfSec = Number(config.crossfadeSeconds || 3);
      if (effectiveEnd > cfSec + 0.5 && (effectiveEnd - audio.currentTime) <= cfSec) {
        playerEntry.crossfadeTriggered = true;
        fadeOutPad(tabId, index, false, cfSec);
        advanceQueue();
      }
    }
  });

  audio.addEventListener('ended', () => {
    if (playerEntry.stopped) return;
    activePlayers.delete(key);
    refreshDuckingVolumes();
    if (fromQueue && queueState.mode && queueState.tabId === tabId && !playerEntry.crossfadeTriggered) {
      advanceQueue();
    } else {
      renderGrid();
      updateStatusBar();
    }
  });

  audio.addEventListener('error', () => {
    if (playerEntry.stopped) return;
    activePlayers.delete(key);
    refreshDuckingVolumes();
    console.error('Erro de áudio:', audio.error, padData.fileUrl);
    showToast(`Erro ao reproduzir "${padData.name}". Verifique se o arquivo ainda existe.`);
    if (fromQueue && queueState.mode && queueState.tabId === tabId) {
      advanceQueue();
    } else {
      renderGrid();
      updateStatusBar();
    }
  });

  try {
    await connectAudioToVu(audio, playerEntry);
    if (playerEntry.stopped || padPlayTokens.get(key) !== myToken) {
      releasePlayer(playerEntry);
      activePlayers.delete(key);
      return;
    }
    await audio.play();
    if (playerEntry.stopped || padPlayTokens.get(key) !== myToken) {
      releasePlayer(playerEntry);
      activePlayers.delete(key);
      return;
    }
    playedPadsInSession.add(key);
    updatePauseUI();
    refreshDuckingVolumes();
    if (config.normalizeAudio && cachedNorm == null) {
      computeTrackNormalizationGain(padData.fileUrl, padData.filePath).then((gain) => {
        if (playerEntry.stopped || playerEntry.fadeTimer) return;
        playerEntry.normGain = gain;
        setPlayerVolume(playerEntry, playerEntry.baseVolume, true);
      });
    }
  } catch (err) {
    if (!playerEntry.stopped) {
      activePlayers.delete(key);
      refreshDuckingVolumes();
      console.error('Falha ao iniciar reprodução:', err);
      showToast(`Não foi possível iniciar "${padData.name}".`);
    }
  }

  renderGrid();
  updateStatusBar();
}

async function playYouTubePad(tabId, index, padData, fromQueue = false, myToken = ++globalPlayGeneration) {
  const key = padKey(tabId, index);
  padPlayTokens.set(key, myToken);
  if (!isOnline()) {
    showToast(`Sem internet (Offline). "${padData.name}" precisa estar online para tocar.`);
    if (fromQueue && queueState.mode && queueState.tabId === tabId) advanceQueue();
    return;
  }
  const videoId = padData.youtubeId || extractYouTubeVideoId(padData.youtubeUrl);
  if (!videoId) {
    showToast(`Link do YouTube inválido em "${padData.name}".`);
    return;
  }

  let iframe;
  try {
    iframe = await ensureYouTubeBridge();
  } catch (err) {
    showToast(err.message || 'YouTube indisponível (verifique sua conexão).');
    if (fromQueue && queueState.mode && queueState.tabId === tabId) advanceQueue();
    return;
  }

  if (padPlayTokens.get(key) !== myToken) {
    return;
  }

  const playerId = `yt-${++ytSeq}`;
  const initialVol = Math.max(0, Math.min(1, config.masterVolume * (padData.volume ?? 1)));
  const playerEntry = {
    type: 'youtube',
    playerId,
    padData,
    fromQueue,
    duration: 0,
    currentTime: 0,
    baseVolume: initialVol,
    fadeMultiplier: 1,
    currentVolume: initialVol * getDuckMultiplierForTab(tabId),
    tabId,
    index,
    fadeTimer: null,
    stopped: false
  };

  activePlayers.set(key, playerEntry);
  ytPlayersById.set(playerId, playerEntry);
  playedPadsInSession.add(key);
  updatePauseUI();
  refreshDuckingVolumes();

  iframe.contentWindow.postMessage(
    {
      cmd: 'play',
      playerId,
      videoId,
      volume: playerEntry.currentVolume,
      loop: !fromQueue && Boolean(padData.loop)
    },
    ytHostOrigin || '*'
  );

  const cueIn = config.cuePointsEnabled !== false ? Number(padData.cueIn || 0) : 0;
  if (cueIn > 0) {
    setTimeout(() => {
      if (!playerEntry.stopped && ytBridgeFrame?.contentWindow) {
        ytBridgeFrame.contentWindow.postMessage({ cmd: 'seekTo', playerId, seconds: cueIn }, ytHostOrigin || '*');
      }
    }, 900);
  }

  renderGrid();
  updateStatusBar();
}

function updatePlayingCardProgress(index, duration, current) {
  const card = padGridEl.children[index];
  if (!card) return;
  const bar = card.querySelector('.pad-progress-bar');
  const timeEl = card.querySelector('.pad-time');
  const safeDuration = duration || 0;
  const safeCurrent = current || 0;
  if (bar && safeDuration > 0) {
    bar.style.width = `${(safeCurrent / safeDuration) * 100}%`;
  }
  if (timeEl && safeDuration > 0) {
    timeEl.textContent = `-${formatTime(safeDuration - safeCurrent)}`;
  }
}

function setPlayerVolume(player, linearVolume, smooth = false) {
  const clamped = Math.max(0, Math.min(1, linearVolume));
  const duckFactor = getDuckMultiplierForTab(player.tabId);
  const fadeFactor = player.fadeMultiplier ?? 1;
  if (player.type === 'youtube') {
    player.baseVolume = clamped;
    const effective = clamped * duckFactor * fadeFactor;
    player.currentVolume = effective;
    if (ytBridgeFrame?.contentWindow && player.playerId) {
      ytBridgeFrame.contentWindow.postMessage({ cmd: 'setVolume', playerId: player.playerId, volume: effective }, ytHostOrigin || '*');
    }
  } else if (player.audio) {
    player.baseVolume = clamped;
    if (player.gainNode && sharedAudioCtx) {
      const effectiveGain = clamped * duckFactor * fadeFactor * (config?.normalizeAudio ? (player.normGain ?? 1) : 1);
      if (smooth) {
        player.gainNode.gain.setTargetAtTime(effectiveGain, sharedAudioCtx.currentTime, 0.08);
      } else {
        player.gainNode.gain.setValueAtTime(effectiveGain, sharedAudioCtx.currentTime);
      }
    } else {
      player.audio.volume = clamped * duckFactor * fadeFactor;
    }
  }
}

function getPlayerVolume(player) {
  if (player.type === 'youtube') return player.baseVolume ?? player.currentVolume ?? 1;
  return player.baseVolume ?? player.audio?.volume ?? 1;
}

function releasePlayer(player) {
  player.stopped = true;
  if (player.fadeTimer) clearInterval(player.fadeTimer);
  if (player.type === 'youtube') {
    if (player.playerId) {
      ytPlayersById.delete(player.playerId);
      if (ytBridgeFrame?.contentWindow) {
        ytBridgeFrame.contentWindow.postMessage({ cmd: 'stop', playerId: player.playerId }, ytHostOrigin || '*');
      }
    }
  } else if (player.audio) {
    player.audio.pause();
    player.audio.removeAttribute('src');
    player.audio.load();
    try {
      player.sourceNode?.disconnect();
      player.gainNode?.disconnect();
    } catch {
      // Ignore disconnect errors on teardown
    }
    player.sourceNode = null;
    player.gainNode = null;
  }
}

function stopPad(tabId, index, stopQueue = true) {
  const key = padKey(tabId, index);
  padPlayTokens.set(key, ++globalPlayGeneration);
  const player = activePlayers.get(key);
  if (player) {
    releasePlayer(player);
    activePlayers.delete(key);
    refreshDuckingVolumes();
  }
  if (stopQueue && queueState.mode) {
    cancelQueue();
  } else {
    renderGrid();
    updateStatusBar();
  }
}

function fadeOutPad(tabId, index, stopQueue = true, customSeconds = null) {
  const key = padKey(tabId, index);
  const player = activePlayers.get(key);
  if (!player) return;

  const fadeSec = customSeconds != null ? customSeconds : (config.fadeSeconds || 2);
  const fadeMs = Math.max(200, fadeSec * 1000);
  const startMultiplier = player.fadeMultiplier ?? 1;
  const steps = 20;
  const intervalMs = fadeMs / steps;
  let step = 0;

  if (player.fadeTimer) clearInterval(player.fadeTimer);
  player.fadeTimer = setInterval(() => {
    step++;
    player.fadeMultiplier = Math.max(0, startMultiplier * (1 - step / steps));
    setPlayerVolume(player, getPlayerVolume(player));
    if (step >= steps) {
      clearInterval(player.fadeTimer);
      stopPad(tabId, index, stopQueue);
    }
  }, intervalMs);
}

function stopAll() {
  globalPlayGeneration++;
  padPlayTokens.clear();
  for (const [, p] of activePlayers.entries()) {
    releasePlayer(p);
  }
  activePlayers.clear();
  stopPfl();
  updatePauseUI();
  cancelQueue();
  renderGrid();
  updateStatusBar();
}

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function startQueue(mode) {
  const tabId = config.activeTab;
  const pads = config.tabs[tabId] || [];
  const visibleCount = getVisiblePadCount();
  let items = [];

  if (mode === 'all' || mode === 'shuffle') {
    items = pads
      .slice(0, visibleCount)
      .map((p, idx) => (p ? idx : -1))
      .filter((idx) => idx !== -1);
    if (items.length === 0) {
      showToast('Adicione pelo menos uma música nesta aba primeiro.');
      return;
    }
    if (mode === 'shuffle') {
      items = shuffleArray(items);
    }
  } else if (mode === 'order') {
    items = getOrderList(tabId).filter((idx) => idx < visibleCount && Boolean(pads[idx]));
    if (items.length === 0) {
      showToast('Clique com o botão direito nos quadrados para definir a ordem (#1, #2...) primeiro.');
      return;
    }
  }

  stopAll();
  queueState.mode = mode;
  queueState.tabId = tabId;
  queueState.items = items;
  queueState.cursor = 0;
  updateOrderUI();
  await playPad(tabId, items[0], true);
}

async function startQueueFromPad(tabId, startIndex) {
  const pads = config.tabs[tabId] || [];
  const visibleCount = getVisiblePadCount();
  const items = pads
    .slice(0, visibleCount)
    .map((p, idx) => (p ? idx : -1))
    .filter((idx) => idx !== -1);
  if (items.length === 0) return;

  const startPos = Math.max(0, items.indexOf(startIndex));
  stopAll();
  queueState.mode = 'all';
  queueState.tabId = tabId;
  queueState.items = items;
  queueState.cursor = startPos;
  updateOrderUI();
  await playPad(tabId, items[startPos], true);
}

async function stepTrack(direction) {
  const tabId = config.activeTab;
  const pads = config.tabs[tabId] || [];
  const visibleCount = getVisiblePadCount();

  if (queueState.mode && queueState.tabId === tabId && queueState.items.length > 0) {
    let targetCursor = queueState.cursor + direction;
    if (targetCursor >= queueState.items.length) {
      if (queueState.repeat || queueState.continuous) {
        if (queueState.mode === 'shuffle') queueState.items = shuffleArray(queueState.items);
        targetCursor = 0;
      } else {
        showToast('Última música da fila.');
        return;
      }
    } else if (targetCursor < 0) {
      targetCursor = (queueState.repeat || queueState.continuous) ? queueState.items.length - 1 : 0;
    }

    for (const [, p] of activePlayers.entries()) {
      releasePlayer(p);
    }
    activePlayers.clear();
    queueState.cursor = targetCursor;
    updateOrderUI();
    await playPad(tabId, queueState.items[targetCursor], true);
    return;
  }

  // No active queue: step relative to currently playing pad in activeTab (or first/last filled)
  const filledIndices = pads
    .slice(0, visibleCount)
    .map((p, idx) => (p ? idx : -1))
    .filter((idx) => idx !== -1);
  if (filledIndices.length === 0) {
    showToast('Nenhuma música adicionada nesta aba.');
    return;
  }

  let currentPadIdx = -1;
  for (const [, p] of activePlayers.entries()) {
    if (p.tabId === tabId) {
      currentPadIdx = p.index;
      break;
    }
  }

  let targetPadIdx;
  if (currentPadIdx === -1) {
    targetPadIdx = direction > 0 ? filledIndices[0] : filledIndices[filledIndices.length - 1];
  } else {
    const pos = filledIndices.indexOf(currentPadIdx);
    const nextPos = (pos + direction + filledIndices.length) % filledIndices.length;
    targetPadIdx = filledIndices[nextPos];
  }

  stopAll();
  if (queueState.continuous) {
    await startQueueFromPad(tabId, targetPadIdx);
  } else {
    await playPad(tabId, targetPadIdx);
  }
}

async function advanceQueue() {
  if (!queueState.mode) return;
  let nextCursor = queueState.cursor + 1;
  if (nextCursor >= queueState.items.length) {
    if ((queueState.repeat || queueState.continuous) && queueState.items.length > 0) {
      if (queueState.mode === 'shuffle') {
        queueState.items = shuffleArray(queueState.items);
      }
      nextCursor = 0;
    } else {
      cancelQueue();
      renderGrid();
      showToast('Playlist finalizada.');
      return;
    }
  }
  queueState.cursor = nextCursor;
  await playPad(queueState.tabId, queueState.items[nextCursor], true);
}

// Settings Dialog
async function populateAudioOutputs() {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const outputs = devices.filter((d) => d.kind === 'audiooutput');
    audioOutputSelect.innerHTML = '<option value="default">Padrão do sistema</option>';
    pflOutputSelect.innerHTML = '<option value="default">Padrão do sistema</option>';
    for (const dev of outputs) {
      if (!dev.deviceId || dev.deviceId === 'default') continue;
      const opt = document.createElement('option');
      opt.value = dev.deviceId;
      opt.textContent = formatAudioDeviceLabel(dev.label, dev.deviceId);
      audioOutputSelect.appendChild(opt);
      pflOutputSelect.appendChild(opt.cloneNode(true));
    }
    audioOutputSelect.value = config.outputDeviceId || 'default';
    pflOutputSelect.value = config.pflDeviceId || 'default';
  } catch (err) {
    console.warn('Erro ao listar dispositivos de áudio:', err);
  }
}

function renderSettingsToggles() {
  tabsTogglesEl.innerHTML = '';
  for (const tab of TAB_CATALOG) {
    const row = document.createElement('label');
    row.className = 'switch-row';

    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = tab.label;
    const desc = document.createElement('small');
    desc.textContent = tab.desc;
    info.append(title, desc);

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'switch-input';
    input.checked = Boolean(config.enabledTabs[tab.id]);

    input.addEventListener('change', async () => {
      const enabledCount = TAB_CATALOG.filter((t) =>
        t.id === tab.id ? input.checked : config.enabledTabs[t.id]
      ).length;

      if (enabledCount === 0) {
        input.checked = true;
        showToast('Pelo menos uma aba precisa ficar ativada.');
        return;
      }

      config.enabledTabs[tab.id] = input.checked;
      if (!config.enabledTabs[config.activeTab]) {
        config.activeTab = TAB_CATALOG.find((t) => config.enabledTabs[t.id]).id;
      }
      await persistConfig();
      renderTabs();
      renderGrid();
      updateOrderUI();
    });

    row.append(info, input);
    tabsTogglesEl.appendChild(row);
  }
}

async function openSettings() {
  renderSettingsToggles();
  singleTrackCheckbox.checked = Boolean(config.singleTrackOnMusicTabs);
  normalizeAudioCheckbox.checked = Boolean(config.normalizeAudio);
  keyboardShortcutsCheckbox.checked = config.keyboardShortcuts !== false;
  if (minimizeToTrayCheckbox) {
    minimizeToTrayCheckbox.checked = Boolean(config.minimizeToTray);
  }
  midiEnabledCheckbox.checked = Boolean(config.midiEnabled);
  themeSelect.value = config.theme || 'dark';
  crossfadeCheckbox.checked = Boolean(config.crossfadeEnabled);
  crossfadeSecondsSelect.value = String(config.crossfadeSeconds || 3);
  cuePointsCheckbox.checked = config.cuePointsEnabled !== false;
  duckingCheckbox.checked = Boolean(config.duckingEnabled);
  duckingPercentSelect.value = String(config.duckingPercent || 35);
  eqEnabledCheckbox.checked = Boolean(config.eqEnabled);
  eqBassInput.value = String(config.eqBass || 0);
  eqMidInput.value = String(config.eqMid || 0);
  eqTrebleInput.value = String(config.eqTreble || 0);
  updateEqControlsUI();
  boldFocusSelect.value = config.boldFocus === 'title' ? 'title' : 'artist';
  randomColorsCheckbox.checked = Boolean(config.randomColorsOnAdd);
  autoCompactCheckbox.checked = Boolean(config.autoCompactOnRemove);
  pflEnabledCheckbox.checked = config.pflEnabled !== false;
  pflStrictCheckbox.checked = config.pflStrictIsolation !== false;
  const pflPct = Math.round((config.pflVolume ?? 0.85) * 100);
  pflVolumeInput.value = String(pflPct);
  pflVolumeValueEl.textContent = `${pflPct}%`;
  await populateAudioOutputs();
  settingsDialog.showModal();
}

function updateEqControlsUI() {
  const b = Number(eqBassInput.value || 0);
  const m = Number(eqMidInput.value || 0);
  const t = Number(eqTrebleInput.value || 0);
  eqBassValEl.textContent = `${b > 0 ? '+' : ''}${b} dB`;
  eqMidValEl.textContent = `${m > 0 ? '+' : ''}${m} dB`;
  eqTrebleValEl.textContent = `${t > 0 ? '+' : ''}${t} dB`;
  eqControlsEl.classList.toggle('is-disabled', !eqEnabledCheckbox.checked);
}

// Pad Editor Dialog
function openPadEditor(tabId, index) {
  const padData = config.tabs[tabId][index];
  const isYouTube = padData && (padData.sourceType === 'youtube' || padData.youtubeId);

  editingPad = {
    tabId,
    index,
    draftSourceType: padData ? (isYouTube ? 'youtube' : 'file') : null,
    draftFilePath: padData?.filePath || '',
    draftFileUrl: padData?.fileUrl || '',
    draftYoutubeId: padData?.youtubeId || '',
    draftYoutubeUrl: padData?.youtubeUrl || ''
  };

  padDialogTitle.textContent = padData
    ? `Editar Quadrado ${String(index + 1).padStart(2, '0')}`
    : `Configurar Quadrado ${String(index + 1).padStart(2, '0')}`;

  if (isYouTube) {
    padFilePathEl.textContent = 'Nenhum arquivo (usando YouTube)';
    padFilePathEl.title = '';
    padYoutubeInput.value = padData.youtubeUrl || `https://www.youtube.com/watch?v=${padData.youtubeId}`;
  } else {
    padFilePathEl.textContent = padData?.filePath || 'Nenhum arquivo';
    padFilePathEl.title = padData?.filePath || '';
    padYoutubeInput.value = '';
  }

  padNameInput.value = padData?.name || '';
  padColorInput.value = padData?.color || DEFAULT_COLORS[tabId] || '#2563eb';
  const volPct = Math.round((padData?.volume ?? 1) * 100);
  padVolumeInput.value = String(volPct);
  padVolumeValueEl.textContent = `${volPct}%`;
  padLoopInput.checked = Boolean(padData?.loop);
  padCueGroupEl.style.display = config.cuePointsEnabled !== false ? '' : 'none';
  padCueInInput.value = String(padData?.cueIn || 0);
  padCueOutInput.value = String(padData?.cueOut || 0);
  btnPadRemove.style.display = padData ? '' : 'none';

  padDialog.showModal();
}

function initColorPresets() {
  colorPresetsEl.innerHTML = '';
  for (const hex of COLOR_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'color-swatch';
    btn.style.background = hex;
    btn.title = hex;
    btn.addEventListener('click', () => {
      padColorInput.value = hex;
    });
    colorPresetsEl.appendChild(btn);
  }
}

// Event Listeners
btnPrevTrack.addEventListener('click', () => stepTrack(-1));
btnPauseAll.addEventListener('click', togglePauseAll);
btnNextTrack.addEventListener('click', () => stepTrack(1));
btnPlayAll.addEventListener('click', () => startQueue('all'));
btnPlayAll.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  queueState.continuous = !queueState.continuous;
  updateContinuousPlayUI();
  schedulePersistConfig(150);
  renderGrid();
  updateStatusBar();
  showToast(
    queueState.continuous
      ? 'Modo contínuo ATIVADO: as faixas tocarão uma após a outra.'
      : 'Modo contínuo desativado.'
  );
});
btnPlayOrder.addEventListener('click', () => startQueue('order'));
btnPlayShuffle.addEventListener('click', () => startQueue('shuffle'));

playlistNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    playlistNameInput.blur();
  }
});

playlistNameInput.addEventListener('change', async () => {
  if (!config) return;
  if (!config.playlistNames) config.playlistNames = {};
  const upper = playlistNameInput.value.trim().toUpperCase();
  playlistNameInput.value = upper;
  config.playlistNames[config.activeTab] = upper;
  updatePlaylistNameUI();
  await persistConfig();
});

gridSearchInput.addEventListener('input', () => {
  renderGrid();
});

btnSaveProfile.addEventListener('click', async () => {
  const tabId = config.activeTab;
  const tabMeta = TAB_CATALOG.find((t) => t.id === tabId);
  const typedName = playlistNameInput.value.trim().toUpperCase();
  const finalName = typedName || (tabMeta?.label || 'PLAYLIST').toUpperCase();
  playlistNameInput.value = finalName;
  if (!config.playlistNames) config.playlistNames = {};
  config.playlistNames[tabId] = finalName;
  await persistConfig();

  const res = await window.padApi.saveNamedPlaylist({
    tabId,
    playlistName: finalName,
    padCount: getVisiblePadCount(),
    pads: config.tabs[tabId] || [],
    order: getOrderList(tabId)
  });
  if (res.error) {
    showToast(res.error);
    return;
  }
  await refreshSavedPlaylistsSelect();
  if (res.id) savedPlaylistsSelect.value = res.id;
  showToast(`Playlist "${finalName}" salva na lista rápida!`);
});

savedPlaylistsSelect.addEventListener('change', async () => {
  const id = savedPlaylistsSelect.value;
  if (btnDeleteProfile) btnDeleteProfile.disabled = !id;
  if (!id) return;
  const res = await window.padApi.loadNamedPlaylist(id);
  if (res.error) {
    showToast(res.error);
    return;
  }
  if (res.filePath) {
    activePlaylistFiles.set(config.activeTab, res.filePath);
  } else {
    activePlaylistFiles.delete(config.activeTab);
  }
  await applyLoadedPlaylistToActiveTab(res);
});

btnDeleteProfile.addEventListener('click', async () => {
  if (config.liveLock) {
    showToast('Modo Bloqueio ao Vivo ativo. Desbloqueie no cadeado para excluir.');
    return;
  }
  const id = savedPlaylistsSelect.value;
  if (!id) return;
  const selectedText = savedPlaylistsSelect.options[savedPlaylistsSelect.selectedIndex]?.textContent || id;
  if (!(await askConfirm(`Excluir "${selectedText}" da lista rápida de playlists?`))) {
    return;
  }
  await window.padApi.deleteNamedPlaylist(id);
  await refreshSavedPlaylistsSelect();
  showToast('Playlist removida da lista rápida.');
});

btnBackupSave.addEventListener('click', async () => {
  const tabId = config.activeTab;
  const tabMeta = TAB_CATALOG.find((t) => t.id === tabId);
  const playlistName = playlistNameInput.value.trim();

  if (!playlistName) {
    saveAsNameInput.value = '';
    saveAsExportFileCheckbox.checked = true;
    saveAsDialog.showModal();
    saveAsNameInput.focus();
    return;
  }

  if (!config.playlistNames) config.playlistNames = {};
  config.playlistNames[tabId] = playlistName;
  updatePlaylistNameUI();
  await persistConfig();

  await window.padApi.saveNamedPlaylist({
    tabId,
    playlistName,
    padCount: getVisiblePadCount(),
    pads: config.tabs[tabId] || [],
    order: getOrderList(tabId)
  });
  await refreshSavedPlaylistsSelect();

  const existingPath = activePlaylistFiles.get(tabId) || '';
  const res = await window.padApi.exportPlaylist({
    tabId,
    tabLabel: tabMeta?.label || tabId,
    playlistName,
    padCount: getVisiblePadCount(),
    pads: config.tabs[tabId] || [],
    order: getOrderList(tabId),
    targetPath: existingPath,
    silent: true
  });
  if (!res.canceled && res.filePath) {
    activePlaylistFiles.set(tabId, res.filePath);
    showToast(`Alterações salvas em "${playlistName}"!`);
  }
});

btnBackupSave.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  saveAsNameInput.value = playlistNameInput.value.trim();
  saveAsExportFileCheckbox.checked = true;
  saveAsDialog.showModal();
  saveAsNameInput.select();
});

saveAsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const newName = saveAsNameInput.value.trim();
  if (!newName) return;

  const tabId = config.activeTab;
  const tabMeta = TAB_CATALOG.find((t) => t.id === tabId);
  if (!config.playlistNames) config.playlistNames = {};
  config.playlistNames[tabId] = newName;
  playlistNameInput.value = newName;
  updatePlaylistNameUI();
  await persistConfig();

  await window.padApi.saveNamedPlaylist({
    tabId,
    playlistName: newName,
    padCount: getVisiblePadCount(),
    pads: config.tabs[tabId] || [],
    order: getOrderList(tabId)
  });
  await refreshSavedPlaylistsSelect();

  if (saveAsExportFileCheckbox.checked) {
    const res = await window.padApi.exportPlaylist({
      tabId,
      tabLabel: tabMeta?.label || tabId,
      playlistName: newName,
      padCount: getVisiblePadCount(),
      pads: config.tabs[tabId] || [],
      order: getOrderList(tabId)
    });
    if (!res.canceled && res.filePath) {
      activePlaylistFiles.set(tabId, res.filePath);
    }
  }

  saveAsDialog.close();
  showToast(`Playlist salva como "${newName}"!`);
});

btnBackupLoad.addEventListener('click', async () => {
  const res = await window.padApi.importPlaylist();
  if (res.canceled) return;
  if (res.error) {
    showToast(res.error);
    return;
  }
  if (res.filePath && res.filePath.toLowerCase().endsWith('.json')) {
    activePlaylistFiles.set(config.activeTab, res.filePath);
  } else {
    activePlaylistFiles.delete(config.activeTab);
  }
  await applyLoadedPlaylistToActiveTab(res);
});

btnRepeat.addEventListener('click', () => {
  queueState.repeat = !queueState.repeat;
  btnRepeat.setAttribute('aria-pressed', String(queueState.repeat));
  updateStatusBar();
});

btnClearOrder.addEventListener('click', () => {
  if (config.liveLock) {
    showToast('Modo Bloqueio ao Vivo ativo. Desbloqueie no cadeado para limpar a ordem.');
    return;
  }
  const order = getOrderList(config.activeTab);
  order.length = 0;
  if (queueState.mode === 'order') cancelQueue();
  updateOrderUI();
  renderGrid();
  showToast('Ordem limpa.');
});

btnNewPlaylist.addEventListener('click', async () => {
  if (config.liveLock) {
    showToast('Modo Bloqueio ao Vivo ativo. Desbloqueie no cadeado para criar nova playlist.');
    return;
  }
  const tabId = config.activeTab;
  const filledCount = (config.tabs[tabId] || []).filter(Boolean).length;
  if (filledCount > 0 && !(await askConfirm('Limpar os quadrados da aba atual para começar uma nova playlist?'))) {
    return;
  }

  stopAll();
  config.tabs[tabId] = Array.from({ length: 70 }, () => null);
  if (!config.playlistNames) config.playlistNames = {};
  config.playlistNames[tabId] = '';
  customOrders.set(tabId, []);
  activePlaylistFiles.delete(tabId);
  await persistConfig();
  updatePlaylistNameUI();
  await refreshSavedPlaylistsSelect();
  updateOrderUI();
  renderGrid();
  updateStatusBar();
  playlistNameInput.focus();
  showToast('Grade limpa! Digite o nome da nova playlist.');
});

btnLiveLock.addEventListener('click', async () => {
  config.liveLock = !config.liveLock;
  updateLiveLockUI();
  renderGrid();
  await persistConfig();
  showToast(
    config.liveLock
      ? 'Modo Bloqueio ao Vivo ATIVADO: edição e arraste travados.'
      : 'Modo Bloqueio ao Vivo desativado.'
  );
});

btnStopAll.addEventListener('click', stopAll);
btnSettings.addEventListener('click', openSettings);

btnGridSize.addEventListener('click', async () => {
  config.padCount = getVisiblePadCount() === MAX_PAD_COUNT ? DEFAULT_PAD_COUNT : MAX_PAD_COUNT;
  await persistConfig();
  updateGridSizeUI();
  renderGrid();
  showToast(`Grade ajustada para ${config.padCount} quadrados.`);
});

let isMasterMuted = false;
let volumeBeforeMute = 100;

function updateMuteButtonUI() {
  if (!btnMuteMaster) return;
  const muted = isMasterMuted || Number(masterVolumeEl.value) === 0;
  btnMuteMaster.classList.toggle('is-muted', muted);
  btnMuteMaster.setAttribute('aria-pressed', String(muted));
  btnMuteMaster.title = muted ? 'Desmutar som principal' : 'Mutar som principal';
  btnMuteMaster.setAttribute('aria-label', muted ? 'Desmutar som principal' : 'Mutar som principal');
}

function applyMasterVolumePercent(pct, persist = true) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const val = clamped / 100;
  masterVolumeEl.value = String(clamped);
  masterVolumeValueEl.textContent = `${clamped}%`;
  config.masterVolume = val;
  for (const [, p] of activePlayers.entries()) {
    const padData = config.tabs[p.tabId]?.[p.index];
    setPlayerVolume(p, val * (padData?.volume ?? 1));
  }
  updateMuteButtonUI();
  if (persist) {
    schedulePersistConfig(350);
  }
}

masterVolumeEl.addEventListener('input', () => {
  const pct = Number(masterVolumeEl.value);
  if (pct > 0) {
    isMasterMuted = false;
    volumeBeforeMute = pct;
  } else {
    isMasterMuted = true;
  }
  applyMasterVolumePercent(pct, true);
});

if (btnMuteMaster) {
  btnMuteMaster.addEventListener('click', () => {
    const currentPct = Number(masterVolumeEl.value);
    if (!isMasterMuted && currentPct > 0) {
      volumeBeforeMute = currentPct;
      isMasterMuted = true;
      applyMasterVolumePercent(0, false);
    } else {
      isMasterMuted = false;
      const restore = volumeBeforeMute > 0 ? volumeBeforeMute : 100;
      applyMasterVolumePercent(restore, true);
    }
  });
}

function formatPanLabel(pan) {
  const pct = Math.round(pan * 100);
  if (pct === 0) return 'C';
  return pct < 0 ? `L${Math.abs(pct)}` : `R${pct}`;
}

function updatePanKnobUI(pan) {
  if (!masterPanKnobEl) return;
  const clamped = Math.max(-1, Math.min(1, Number(pan) || 0));
  const angle = clamped * 135;
  const pct = Math.round(clamped * 100);
  const label = formatPanLabel(clamped);

  if (masterPanPointerEl) {
    masterPanPointerEl.style.transform = `rotate(${angle}deg)`;
  }
  if (masterPanValueEl) {
    masterPanValueEl.textContent = label;
    masterPanValueEl.classList.toggle('is-center', pct === 0);
  }
  masterPanKnobEl.classList.toggle('is-center', pct === 0);
  masterPanKnobEl.setAttribute('aria-valuenow', String(pct));
  masterPanKnobEl.setAttribute('aria-valuetext', label);
}

function applyMasterPan(panValue, persist = true) {
  const num = Number(panValue);
  const clamped = Number.isFinite(num) ? Math.max(-1, Math.min(1, num)) : 0;
  const rounded = Math.round(clamped * 100) / 100;
  if (config) {
    config.masterPan = rounded;
  }
  if (sharedPanner && sharedAudioCtx) {
    sharedPanner.pan.setTargetAtTime(rounded, sharedAudioCtx.currentTime, 0.015);
  }
  updatePanKnobUI(rounded);
  if (persist) {
    schedulePersistConfig(350);
  }
}

if (masterPanKnobEl) {
  let isDraggingPan = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartPan = 0;

  masterPanKnobEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    isDraggingPan = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStartPan = Number(config?.masterPan ?? 0);
    masterPanKnobEl.classList.add('is-dragging');
    masterPanKnobEl.setPointerCapture(e.pointerId);
    masterPanKnobEl.focus();
  });

  masterPanKnobEl.addEventListener('pointermove', (e) => {
    if (!isDraggingPan) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    const raw = dragStartPan + (dx - dy) / 90;
    const snapped = Math.abs(raw) < 0.04 ? 0 : raw;
    applyMasterPan(snapped, false);
  });

  const endPanDrag = (e) => {
    if (!isDraggingPan) return;
    isDraggingPan = false;
    masterPanKnobEl.classList.remove('is-dragging');
    if (masterPanKnobEl.hasPointerCapture(e.pointerId)) {
      masterPanKnobEl.releasePointerCapture(e.pointerId);
    }
    schedulePersistConfig(350);
  };

  masterPanKnobEl.addEventListener('pointerup', endPanDrag);
  masterPanKnobEl.addEventListener('pointercancel', endPanDrag);

  masterPanKnobEl.addEventListener('dblclick', () => {
    applyMasterPan(0, true);
  });

  masterPanKnobEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const step = e.deltaY < 0 || e.deltaX > 0 ? 0.05 : -0.05;
      const next = (Number(config?.masterPan ?? 0)) + step;
      const snapped = Math.abs(next) < 0.03 ? 0 : next;
      applyMasterPan(snapped, true);
    },
    { passive: false }
  );

  masterPanKnobEl.addEventListener('keydown', (e) => {
    const cur = Number(config?.masterPan ?? 0);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      applyMasterPan(cur - 0.05, true);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      applyMasterPan(cur + 0.05, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      applyMasterPan(-1, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      applyMasterPan(1, true);
    } else if (e.key === '0' || e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      applyMasterPan(0, true);
    }
  });
}

if (minimizeToTrayCheckbox) {
  minimizeToTrayCheckbox.addEventListener('change', async () => {
    config.minimizeToTray = minimizeToTrayCheckbox.checked;
    await persistConfig();
  });
}

fadeSelectEl.addEventListener('change', async () => {
  config.fadeSeconds = Number(fadeSelectEl.value);
  await persistConfig();
});

singleTrackCheckbox.addEventListener('change', async () => {
  config.singleTrackOnMusicTabs = singleTrackCheckbox.checked;
  await persistConfig();
});

normalizeAudioCheckbox.addEventListener('change', async () => {
  config.normalizeAudio = normalizeAudioCheckbox.checked;
  await persistConfig();
  for (const [, p] of activePlayers.entries()) {
    if (p.type !== 'file') continue;
    if (config.normalizeAudio && p.padData && !normalizedGainCache.has(normalizeFilePath(p.padData.filePath || p.padData.fileUrl))) {
      computeTrackNormalizationGain(p.padData.fileUrl, p.padData.filePath).then((gain) => {
        if (p.stopped) return;
        p.normGain = gain;
        setPlayerVolume(p, p.baseVolume, true);
      });
    } else {
      setPlayerVolume(p, p.baseVolume, true);
    }
  }
});

keyboardShortcutsCheckbox.addEventListener('change', async () => {
  config.keyboardShortcuts = keyboardShortcutsCheckbox.checked;
  await persistConfig();
  renderGrid();
});

crossfadeCheckbox.addEventListener('change', async () => {
  config.crossfadeEnabled = crossfadeCheckbox.checked;
  await persistConfig();
});

crossfadeSecondsSelect.addEventListener('change', async () => {
  config.crossfadeSeconds = Number(crossfadeSecondsSelect.value);
  await persistConfig();
});

cuePointsCheckbox.addEventListener('change', async () => {
  config.cuePointsEnabled = cuePointsCheckbox.checked;
  await persistConfig();
});

duckingCheckbox.addEventListener('change', async () => {
  config.duckingEnabled = duckingCheckbox.checked;
  await persistConfig();
  refreshDuckingVolumes();
});

duckingPercentSelect.addEventListener('change', async () => {
  config.duckingPercent = Number(duckingPercentSelect.value);
  await persistConfig();
  refreshDuckingVolumes();
});

eqEnabledCheckbox.addEventListener('change', async () => {
  config.eqEnabled = eqEnabledCheckbox.checked;
  updateEqControlsUI();
  applyEqSettings();
  await persistConfig();
});

for (const [inputEl, key] of [
  [eqBassInput, 'eqBass'],
  [eqMidInput, 'eqMid'],
  [eqTrebleInput, 'eqTreble']
]) {
  inputEl.addEventListener('input', () => {
    config[key] = Number(inputEl.value);
    updateEqControlsUI();
    applyEqSettings();
  });
  inputEl.addEventListener('change', async () => {
    config[key] = Number(inputEl.value);
    await persistConfig();
  });
}

btnEqReset.addEventListener('click', async () => {
  config.eqBass = 0;
  config.eqMid = 0;
  config.eqTreble = 0;
  eqBassInput.value = '0';
  eqMidInput.value = '0';
  eqTrebleInput.value = '0';
  updateEqControlsUI();
  applyEqSettings();
  await persistConfig();
});

document.querySelectorAll('.settings-nav-btn[data-settings-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.getAttribute('data-settings-tab');
    document.querySelectorAll('.settings-nav-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
    document.querySelectorAll('.settings-pane').forEach((pane) => {
      pane.classList.toggle('is-active', pane.getAttribute('data-settings-pane') === target);
    });
  });
});

boldFocusSelect.addEventListener('change', async () => {
  config.boldFocus = boldFocusSelect.value === 'title' ? 'title' : 'artist';
  await persistConfig();
  renderGrid();
});

randomColorsCheckbox.addEventListener('change', async () => {
  config.randomColorsOnAdd = randomColorsCheckbox.checked;
  if (config.randomColorsOnAdd) {
    const count = applyRandomColorsToTab(config.activeTab);
    await persistConfig();
    renderGrid();
    if (count > 0) showToast(`Cores aleatórias aplicadas em ${count} quadrado(s)!`);
    return;
  }
  await persistConfig();
});

btnRandomizeColors.addEventListener('click', async () => {
  const count = applyRandomColorsToTab(config.activeTab);
  if (count === 0) {
    showToast('Nenhum quadrado preenchido nesta aba.');
    return;
  }
  await persistConfig();
  renderGrid();
  showToast(`Cores sorteadas em ${count} quadrado(s)!`);
});

autoCompactCheckbox.addEventListener('change', async () => {
  config.autoCompactOnRemove = autoCompactCheckbox.checked;
  await persistConfig();
});

pflEnabledCheckbox.addEventListener('change', async () => {
  config.pflEnabled = pflEnabledCheckbox.checked;
  if (!config.pflEnabled) stopPfl();
  await persistConfig();
  renderGrid();
});

pflStrictCheckbox.addEventListener('change', async () => {
  config.pflStrictIsolation = pflStrictCheckbox.checked;
  await persistConfig();
});

pflVolumeInput.addEventListener('input', () => {
  const vol = Math.max(0.1, Math.min(1, Number(pflVolumeInput.value) / 100));
  config.pflVolume = vol;
  pflVolumeValueEl.textContent = `${pflVolumeInput.value}%`;
  if (pflPlayer?.audio) {
    pflPlayer.audio.volume = vol;
  }
  schedulePersistConfig(350);
});

audioOutputSelect.addEventListener('change', async () => {
  config.outputDeviceId = audioOutputSelect.value;
  await persistConfig();
  if (sharedAudioCtx && typeof sharedAudioCtx.setSinkId === 'function') {
    try {
      await sharedAudioCtx.setSinkId(config.outputDeviceId);
    } catch (err) {
      console.warn('Erro ao trocar saída no contexto de áudio:', err);
    }
  }
  for (const [, p] of activePlayers.entries()) {
    if (p.type === 'file' && p.audio && typeof p.audio.setSinkId === 'function') {
      try {
        await p.audio.setSinkId(config.outputDeviceId);
      } catch (err) {
        console.warn('Erro ao trocar saída de áudio:', err);
      }
    }
  }
});

pflOutputSelect.addEventListener('change', async () => {
  config.pflDeviceId = pflOutputSelect.value;
  await persistConfig();
  if (pflPlayer?.audio && typeof pflPlayer.audio.setSinkId === 'function') {
    try {
      await pflPlayer.audio.setSinkId(config.pflDeviceId);
    } catch (err) {
      console.warn('Erro ao trocar saída PFL:', err);
    }
  }
});

btnTestPfl.addEventListener('click', async () => {
  try {
    const ctx = new AudioContext();
    if (config.pflDeviceId && config.pflDeviceId !== 'default' && typeof ctx.setSinkId === 'function') {
      await ctx.setSinkId(config.pflDeviceId);
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 659.25;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    setTimeout(() => ctx.close(), 500);
  } catch {
    showToast('Não foi possível testar a saída de pré-escuta.');
  }
});

btnTestOutput.addEventListener('click', async () => {
  try {
    const ctx = new AudioContext();
    if (config.outputDeviceId && config.outputDeviceId !== 'default' && typeof ctx.setSinkId === 'function') {
      await ctx.setSinkId(config.outputDeviceId);
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 523.25;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    setTimeout(() => ctx.close(), 500);
  } catch (err) {
    showToast('Não foi possível testar a saída de áudio.');
  }
});

themeSelect.addEventListener('change', async () => {
  config.theme = themeSelect.value || 'dark';
  applyTheme(config.theme);
  await persistConfig();
});

midiEnabledCheckbox.addEventListener('change', async () => {
  config.midiEnabled = midiEnabledCheckbox.checked;
  await persistConfig();
  await syncMidiState();
});

btnRelocateFolder.addEventListener('click', async () => {
  const res = await window.padApi.relocateMissingFolder(config);
  if (res.canceled) return;
  if (res.config) config = res.config;
  renderGrid();
  if (res.updatedCount > 0) {
    showToast(`${res.updatedCount} arquivo(s) reconectado(s) com sucesso!`);
  } else if (res.remainingMissing > 0) {
    showToast(`Nenhum arquivo perdido encontrado na pasta selecionada (${res.remainingMissing} ainda pendente(s)).`);
  } else {
    showToast('Não havia arquivos perdidos para relocalizar.');
  }
});

btnExportZip.addEventListener('click', async () => {
  const tabId = config.activeTab;
  const tabMeta = TAB_CATALOG.find((t) => t.id === tabId);
  const playlistName = playlistNameInput.value.trim();

  exportZipStatusEl.classList.remove('is-hidden', 'is-done', 'is-error');
  exportZipBarEl.style.width = '40%';
  exportZipTextEl.textContent = 'Compactando músicas e gerando pacote...';
  btnExportZip.disabled = true;

  try {
    const res = await window.padApi.exportPlaylistZip({
      tabId,
      tabLabel: tabMeta?.label || tabId,
      playlistName,
      padCount: getVisiblePadCount(),
      pads: config.tabs[tabId] || [],
      order: getOrderList(tabId)
    });
    if (res.canceled) {
      exportZipStatusEl.classList.add('is-hidden');
      return;
    }
    if (res.error) {
      exportZipStatusEl.classList.add('is-error');
      exportZipBarEl.style.width = '100%';
      exportZipTextEl.textContent = res.error;
      showToast(res.error);
      return;
    }
    exportZipStatusEl.classList.add('is-done');
    exportZipBarEl.style.width = '100%';
    const msg = `Pacote exportado com sucesso (${res.copiedFiles} música(s))!`;
    exportZipTextEl.textContent = msg;
    playbackStatusEl.textContent = msg;
    showToast(msg);
  } finally {
    btnExportZip.disabled = false;
  }
});

btnOpenDataFolder.addEventListener('click', () => {
  window.padApi.openDataFolder();
});

if (btnOpenLogsFolder) {
  btnOpenLogsFolder.addEventListener('click', () => {
    window.padApi.openLogsFolder();
  });
}

window.addEventListener('error', (event) => {
  window.padApi?.logEvent?.('ERROR', 'renderer', event?.message || 'Erro no renderer', {
    filename: event?.filename,
    lineno: event?.lineno
  });
});

window.addEventListener('unhandledrejection', (event) => {
  window.padApi?.logEvent?.('ERROR', 'renderer', 'Promise rejeitada no renderer', {
    reason: event?.reason?.message || String(event?.reason || '')
  });
});

function setUpdaterUI({ state, version, percent, message }) {
  updaterStatusBoxEl.classList.remove('is-hidden', 'is-done', 'is-error');
  if (state === 'checking') {
    updaterProgressBarEl.style.width = '30%';
    updaterStatusTextEl.textContent = 'Verificando atualizações no GitHub...';
  } else if (state === 'available') {
    updaterProgressBarEl.style.width = '45%';
    updaterStatusTextEl.textContent = `Nova versão v${version} encontrada! Baixando...`;
  } else if (state === 'progress') {
    updaterProgressBarEl.style.width = `${Math.max(5, Math.min(100, percent || 0))}%`;
    updaterStatusTextEl.textContent = `Baixando atualização: ${percent || 0}%`;
  } else if (state === 'downloaded') {
    updaterStatusBoxEl.classList.add('is-done');
    updaterProgressBarEl.style.width = '100%';
    updaterStatusTextEl.textContent = `Versão v${version} pronta para instalar!`;
    btnInstallUpdate.classList.remove('is-hidden');
    btnCheckUpdates.disabled = false;
    showToast(`Atualização v${version} pronta! Abra Configurações para reiniciar e instalar.`);
  } else if (state === 'not-available') {
    updaterStatusBoxEl.classList.add('is-done');
    updaterProgressBarEl.style.width = '100%';
    updaterStatusTextEl.textContent = `Você já está na versão mais recente (v${version}).`;
    btnCheckUpdates.disabled = false;
  } else if (state === 'error') {
    updaterStatusBoxEl.classList.add('is-error');
    updaterProgressBarEl.style.width = '100%';
    updaterStatusTextEl.textContent = message || 'Erro ao verificar atualizações.';
    btnCheckUpdates.disabled = false;
  }
}

window.padApi.onUpdaterStatus((payload) => {
  if (payload) setUpdaterUI(payload);
});

btnCheckUpdates.addEventListener('click', async () => {
  btnCheckUpdates.disabled = true;
  btnInstallUpdate.classList.add('is-hidden');
  setUpdaterUI({ state: 'checking' });

  const res = await window.padApi.checkForUpdates();
  if (res?.devMode) {
    updaterStatusBoxEl.classList.remove('is-hidden', 'is-error');
    updaterStatusBoxEl.classList.add('is-done');
    updaterProgressBarEl.style.width = '100%';
    updaterStatusTextEl.textContent = `Modo desenvolvimento (v${res.version}). Atualizações automáticas funcionam na versão instalada (.exe).`;
    btnCheckUpdates.disabled = false;
    return;
  }
  if (res?.error) {
    setUpdaterUI({ state: 'error', message: res.error });
  }
});

btnInstallUpdate.addEventListener('click', () => {
  window.padApi.installUpdateNow();
});

btnPadPickFile.addEventListener('click', async () => {
  const meta = await window.padApi.pickAudioFile();
  if (!meta || !editingPad) return;
  const dupIndex = findDuplicatePadIndex(editingPad.tabId, meta.filePath, editingPad.index);
  if (dupIndex !== -1) {
    showToast(`A música "${meta.defaultName}" já está adicionada no Pad ${String(dupIndex + 1).padStart(2, '0')}.`);
    return;
  }
  editingPad.draftSourceType = 'file';
  editingPad.draftFilePath = meta.filePath;
  editingPad.draftFileUrl = meta.fileUrl;
  editingPad.draftYoutubeId = '';
  editingPad.draftYoutubeUrl = '';
  padFilePathEl.textContent = meta.filePath;
  padFilePathEl.title = meta.filePath;
  padYoutubeInput.value = '';
  if (!padNameInput.value.trim()) {
    padNameInput.value = meta.defaultName;
  }
});

async function applyYouTubeDraft(rawUrl) {
  if (!editingPad) return false;
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    showToast('Link do YouTube inválido.');
    return false;
  }
  const dupIndex = findDuplicateYouTubeIndex(editingPad.tabId, videoId, editingPad.index);
  if (dupIndex !== -1) {
    showToast(`Este vídeo do YouTube já está adicionado no Pad ${String(dupIndex + 1).padStart(2, '0')}.`);
    return false;
  }
  editingPad.draftSourceType = 'youtube';
  editingPad.draftYoutubeId = videoId;
  editingPad.draftYoutubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
  editingPad.draftFilePath = '';
  editingPad.draftFileUrl = '';
  padFilePathEl.textContent = 'Nenhum arquivo (usando YouTube)';
  padFilePathEl.title = '';
  if (!padNameInput.value.trim()) {
    padNameInput.value = await fetchYouTubeTitle(videoId);
  }
  return true;
}

btnPadUseYoutube.addEventListener('click', async () => {
  const ok = await applyYouTubeDraft(padYoutubeInput.value);
  if (ok) showToast('Link do YouTube pronto! Clique em Salvar.');
});

btnClearColor.addEventListener('click', () => {
  if (!editingPad) return;
  padColorInput.value = DEFAULT_COLORS[editingPad.tabId] || '#2563eb';
});

padVolumeInput.addEventListener('input', () => {
  padVolumeValueEl.textContent = `${padVolumeInput.value}%`;
});

btnPadRemove.addEventListener('click', async () => {
  if (!editingPad) return;
  const { tabId, index } = editingPad;
  await removePadAt(tabId, index);
  padDialog.close();
});

padForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!editingPad) return;

  if (!editingPad.draftSourceType) {
    if (padYoutubeInput.value.trim()) {
      const ok = await applyYouTubeDraft(padYoutubeInput.value);
      if (!ok) return;
    } else {
      showToast('Escolha um arquivo no PC ou informe um link do YouTube.');
      return;
    }
  }

  const cueInVal = Math.max(0, Number(padCueInInput.value) || 0);
  const cueOutVal = Math.max(0, Number(padCueOutInput.value) || 0);
  if (cueOutVal > 0 && cueOutVal <= cueInVal) {
    showToast('Cue Out deve ser maior que Cue In (ou 0 para tocar até o fim).');
    padCueOutInput.focus();
    return;
  }

  const { tabId, index, draftSourceType, draftFilePath, draftFileUrl, draftYoutubeId, draftYoutubeUrl } = editingPad;
  const existing = config.tabs[tabId][index] || {};
  const base = {
    ...existing,
    name: padNameInput.value.trim() || 'Sem nome',
    color: padColorInput.value,
    volume: Number(padVolumeInput.value) / 100,
    loop: padLoopInput.checked,
    cueIn: cueInVal,
    cueOut: cueOutVal
  };

  if (draftSourceType === 'youtube') {
    delete base.filePath;
    delete base.fileUrl;
    config.tabs[tabId][index] = {
      ...base,
      sourceType: 'youtube',
      youtubeId: draftYoutubeId,
      youtubeUrl: draftYoutubeUrl
    };
  } else {
    delete base.youtubeId;
    delete base.youtubeUrl;
    config.tabs[tabId][index] = {
      ...base,
      sourceType: 'file',
      filePath: draftFilePath,
      fileUrl: draftFileUrl
    };
  }

  await persistConfig();
  padDialog.close();
  renderGrid();
});

document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-close-dialog');
    document.getElementById(id)?.close();
  });
});

window.addEventListener('keydown', async (e) => {
  if (settingsDialog.open || padDialog.open || saveAsDialog.open || confirmDialog.open) return;

  const tag = document.activeElement?.tagName;
  const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

  if (e.key === 'Escape') {
    if (isTyping) {
      document.activeElement.blur();
    } else {
      stopAll();
    }
    return;
  }

  if (isTyping || e.ctrlKey || e.altKey || e.metaKey || config?.keyboardShortcuts === false) return;

  const upperKey = String(e.key || '').toUpperCase();
  const idx = PAD_SHORTCUT_KEYS.indexOf(upperKey);
  if (idx === -1 || idx >= getVisiblePadCount()) return;

  const tabId = config.activeTab;
  const padData = config.tabs[tabId]?.[idx];
  if (!padData) return;

  e.preventDefault();
  if (activePlayers.has(padKey(tabId, idx))) {
    stopPad(tabId, idx, true);
  } else if (queueState.continuous) {
    await startQueueFromPad(tabId, idx);
  } else {
    cancelQueue();
    await playPad(tabId, idx);
  }
});

window.addEventListener('online', () => {
  updateConnectionStatus();
  renderGrid();
  showToast('Conexão restabelecida (Online).');
});

window.addEventListener('offline', () => {
  updateConnectionStatus();
  renderGrid();
  showToast('Sem conexão (Offline). Links do YouTube ficaram desativados.');
});

async function bootstrap() {
  initColorPresets();
  initVuMeter();
  initLiveClock();
  updateConnectionStatus();
  config = await window.padApi.loadConfig();
  if (config.customOrders && typeof config.customOrders === 'object') {
    for (const [id, arr] of Object.entries(config.customOrders)) {
      if (Array.isArray(arr)) customOrders.set(id, [...arr]);
    }
  }
  queueState.continuous = Boolean(config.continuousPlay);
  updateContinuousPlayUI();
  const initialVolPct = Math.round((config.masterVolume ?? 1) * 100);
  masterVolumeEl.value = String(initialVolPct);
  masterVolumeValueEl.textContent = `${masterVolumeEl.value}%`;
  if (initialVolPct > 0) volumeBeforeMute = initialVolPct;
  isMasterMuted = initialVolPct === 0;
  updateMuteButtonUI();
  applyMasterPan(config.masterPan ?? 0, false);
  fadeSelectEl.value = String(config.fadeSeconds ?? 2);
  const verInfo = await window.padApi.getAppVersionInfo();
  if (appVersionLabelEl && verInfo?.version) {
    appVersionLabelEl.textContent = `v${verInfo.version}`;
  }
  applyTheme(config.theme);
  updateLiveLockUI();
  initMediaSessionKeys();
  await syncMidiState();
  updatePlaylistNameUI();
  updateGridSizeUI();
  await refreshSavedPlaylistsSelect();
  renderTabs();
  renderGrid();
  updateOrderUI();
  updateStatusBar();
}

bootstrap();
