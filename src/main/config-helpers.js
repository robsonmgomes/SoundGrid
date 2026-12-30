const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const MAX_PAD_COUNT = 70;
const DEFAULT_PAD_COUNT = 35;
const TAB_IDS = ['musicas', 'sfx', 'fx', 'trilhas', 'vinhetas'];
const ALLOWED_AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac', '.webm', '.opus']);

function createDefaultConfig() {
  const tabs = {};
  for (const id of TAB_IDS) {
    tabs[id] = Array.from({ length: MAX_PAD_COUNT }, () => null);
  }
  return {
    enabledTabs: {
      musicas: true,
      sfx: false,
      fx: false,
      trilhas: false,
      vinhetas: false
    },
    activeTab: 'musicas',
    padCount: DEFAULT_PAD_COUNT,
    theme: 'dark',
    boldFocus: 'artist',
    randomColorsOnAdd: false,
    autoCompactOnRemove: false,
    minimizeToTray: false,
    playlistNames: {},
    customOrders: {},
    continuousPlay: false,
    masterVolume: 1.0,
    masterPan: 0,
    fadeSeconds: 2,
    singleTrackOnMusicTabs: true,
    normalizeAudio: false,
    keyboardShortcuts: true,
    midiEnabled: false,
    liveLock: false,
    crossfadeEnabled: false,
    crossfadeSeconds: 3,
    cuePointsEnabled: true,
    duckingEnabled: false,
    duckingPercent: 35,
    eqEnabled: false,
    eqBass: 0,
    eqMid: 0,
    eqTreble: 0,
    outputDeviceId: 'default',
    pflEnabled: true,
    pflStrictIsolation: true,
    pflVolume: 0.85,
    pflDeviceId: 'default',
    tabs
  };
}

function normalizePadItem(item, checkExists = fs.existsSync) {
  if (!item || typeof item !== 'object') return null;

  if (item.sourceType === 'youtube' || item.youtubeId) {
    const youtubeId = String(item.youtubeId || '').trim();
    if (!youtubeId) return null;
    return {
      sourceType: 'youtube',
      youtubeId,
      youtubeUrl: String(item.youtubeUrl || `https://www.youtube.com/watch?v=${youtubeId}`),
      name: String(item.name || `YouTube (${youtubeId})`).slice(0, 40),
      color: typeof item.color === 'string' ? item.color : '',
      volume: typeof item.volume === 'number' ? Math.max(0, Math.min(1, item.volume)) : 1,
      loop: Boolean(item.loop),
      cueIn: typeof item.cueIn === 'number' && item.cueIn >= 0 ? item.cueIn : 0,
      cueOut: typeof item.cueOut === 'number' && item.cueOut > 0 ? item.cueOut : 0,
      missing: false
    };
  }

  if (!item.filePath) return null;
  const filePathStr = String(item.filePath);
  return {
    sourceType: 'file',
    filePath: filePathStr,
    fileUrl: pathToFileURL(filePathStr).href,
    name: String(item.name || path.basename(filePathStr, path.extname(filePathStr))).slice(0, 40),
    color: typeof item.color === 'string' ? item.color : '',
    volume: typeof item.volume === 'number' ? Math.max(0, Math.min(1, item.volume)) : 1,
    loop: Boolean(item.loop),
    cueIn: typeof item.cueIn === 'number' && item.cueIn >= 0 ? item.cueIn : 0,
    cueOut: typeof item.cueOut === 'number' && item.cueOut > 0 ? item.cueOut : 0,
    missing: !checkExists(filePathStr)
  };
}

function stripTransientPadFields(pad) {
  if (!pad) return null;
  const { missing, ...rest } = pad;
  return rest;
}

function slugifyPlaylistId(name) {
  const base = String(name || 'playlist')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'playlist';
}

function isSafeChildPath(parentDir, targetPath) {
  const resolvedParent = path.resolve(parentDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedParent + path.sep);
}

function buildPlaylistBackupObject(payload, fallbackName) {
  const rawName = String(payload?.playlistName || '').trim();
  const pads = Array.isArray(payload?.pads)
    ? Array.from({ length: MAX_PAD_COUNT }, (_, idx) => stripTransientPadFields(normalizePadItem(payload.pads[idx])))
    : Array.from({ length: MAX_PAD_COUNT }, () => null);

  return {
    app: 'SoundGrid',
    version: 1,
    exportedAt: new Date().toISOString(),
    tabId: String(payload?.tabId || 'musicas'),
    playlistName: rawName || fallbackName,
    padCount: payload?.padCount === MAX_PAD_COUNT ? MAX_PAD_COUNT : DEFAULT_PAD_COUNT,
    order: Array.isArray(payload?.order)
      ? payload.order.filter((n) => Number.isInteger(n) && n >= 0 && n < MAX_PAD_COUNT)
      : [],
    pads
  };
}

function parsePlaylistBackupContent(content, fallbackName, checkExists = fs.existsSync) {
  const parsed = JSON.parse(content);
  if (!parsed || !Array.isArray(parsed.pads)) {
    return { error: 'Arquivo não é um backup válido do SoundGrid.' };
  }

  const pads = Array.from({ length: MAX_PAD_COUNT }, (_, idx) => normalizePadItem(parsed.pads[idx], checkExists));
  const hasHighPads = pads.slice(DEFAULT_PAD_COUNT).some(Boolean);
  const padCount = parsed.padCount === MAX_PAD_COUNT || hasHighPads ? MAX_PAD_COUNT : DEFAULT_PAD_COUNT;
  const order = Array.isArray(parsed.order)
    ? parsed.order.filter((n) => Number.isInteger(n) && n >= 0 && n < MAX_PAD_COUNT && Boolean(pads[n]))
    : [];

  const playlistName =
    typeof parsed.playlistName === 'string' && parsed.playlistName.trim()
      ? parsed.playlistName.trim().slice(0, 40)
      : String(fallbackName || '')
          .replace(/\.(json|zip|bkp)$/i, '')
          .replace(/-pacote$/i, '')
          .replace(/_/g, ' ')
          .trim()
          .slice(0, 40);

  return { playlistName, pads, order, padCount };
}

function normalizeConfig(raw, checkExists = fs.existsSync) {
  const defaults = createDefaultConfig();
  const cfg = {
    ...defaults,
    ...(raw && typeof raw === 'object' ? raw : {}),
    padCount: raw?.padCount === 70 ? 70 : DEFAULT_PAD_COUNT,
    theme: ['dark', 'contrast', 'studio'].includes(raw?.theme) ? raw.theme : 'dark',
    boldFocus: raw?.boldFocus === 'title' ? 'title' : 'artist',
    randomColorsOnAdd: Boolean(raw?.randomColorsOnAdd),
    autoCompactOnRemove: Boolean(raw?.autoCompactOnRemove),
    minimizeToTray: Boolean(raw?.minimizeToTray),
    normalizeAudio: Boolean(raw?.normalizeAudio),
    keyboardShortcuts: raw?.keyboardShortcuts === undefined ? true : Boolean(raw.keyboardShortcuts),
    midiEnabled: Boolean(raw?.midiEnabled),
    liveLock: Boolean(raw?.liveLock),
    outputDeviceId: typeof raw?.outputDeviceId === 'string' && raw.outputDeviceId ? raw.outputDeviceId : 'default',
    pflEnabled: raw?.pflEnabled === undefined ? true : Boolean(raw.pflEnabled),
    pflStrictIsolation: raw?.pflStrictIsolation === undefined ? true : Boolean(raw.pflStrictIsolation),
    pflVolume: typeof raw?.pflVolume === 'number' ? Math.max(0, Math.min(1, raw.pflVolume)) : 0.85,
    pflDeviceId: typeof raw?.pflDeviceId === 'string' && raw.pflDeviceId ? raw.pflDeviceId : 'default',
    crossfadeEnabled: Boolean(raw?.crossfadeEnabled),
    crossfadeSeconds: [1, 2, 3, 5].includes(Number(raw?.crossfadeSeconds)) ? Number(raw.crossfadeSeconds) : 3,
    cuePointsEnabled: raw?.cuePointsEnabled === undefined ? true : Boolean(raw.cuePointsEnabled),
    duckingEnabled: Boolean(raw?.duckingEnabled),
    duckingPercent: [20, 35, 50, 70].includes(Number(raw?.duckingPercent)) ? Number(raw.duckingPercent) : 35,
    eqEnabled: Boolean(raw?.eqEnabled),
    masterPan:
      typeof raw?.masterPan === 'number' && Number.isFinite(raw.masterPan)
        ? Math.max(-1, Math.min(1, raw.masterPan))
        : 0,
    eqBass: typeof raw?.eqBass === 'number' ? Math.max(-12, Math.min(12, raw.eqBass)) : 0,
    eqMid: typeof raw?.eqMid === 'number' ? Math.max(-12, Math.min(12, raw.eqMid)) : 0,
    eqTreble: typeof raw?.eqTreble === 'number' ? Math.max(-12, Math.min(12, raw.eqTreble)) : 0,
    enabledTabs: {
      ...defaults.enabledTabs,
      ...(raw?.enabledTabs || {})
    },
    tabs: { ...defaults.tabs }
  };

  const hasEnabled = TAB_IDS.some((id) => Boolean(cfg.enabledTabs[id]));
  if (!hasEnabled) {
    cfg.enabledTabs.musicas = true;
  }

  for (const id of TAB_IDS) {
    const arr = Array.isArray(raw?.tabs?.[id]) ? raw.tabs[id] : [];
    cfg.tabs[id] = Array.from({ length: MAX_PAD_COUNT }, (_, idx) => normalizePadItem(arr[idx], checkExists));
  }

  const normalizedNames = {};
  const normalizedOrders = {};
  for (const id of TAB_IDS) {
    const val = raw?.playlistNames?.[id];
    normalizedNames[id] = typeof val === 'string' ? val.trim().slice(0, 40) : '';
    const orderArr = Array.isArray(raw?.customOrders?.[id]) ? raw.customOrders[id] : [];
    const seen = new Set();
    normalizedOrders[id] = orderArr.filter((n) => {
      if (!Number.isInteger(n) || n < 0 || n >= MAX_PAD_COUNT || !cfg.tabs[id][n] || seen.has(n)) return false;
      seen.add(n);
      return true;
    });
  }
  cfg.playlistNames = normalizedNames;
  cfg.customOrders = normalizedOrders;
  cfg.continuousPlay = Boolean(raw?.continuousPlay);

  if (!cfg.enabledTabs[cfg.activeTab]) {
    cfg.activeTab = TAB_IDS.find((id) => cfg.enabledTabs[id]) || 'musicas';
  }

  return cfg;
}

module.exports = {
  MAX_PAD_COUNT,
  DEFAULT_PAD_COUNT,
  TAB_IDS,
  ALLOWED_AUDIO_EXTS,
  createDefaultConfig,
  normalizePadItem,
  stripTransientPadFields,
  slugifyPlaylistId,
  isSafeChildPath,
  buildPlaylistBackupObject,
  parsePlaylistBackupContent,
  normalizeConfig
};
