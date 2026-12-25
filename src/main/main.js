const { app, BrowserWindow, ipcMain, dialog, shell, session } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const http = require('http');
const os = require('os');
const AdmZip = require('adm-zip');
const { pathToFileURL } = require('url');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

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
    playlistNames: {},
    customOrders: {},
    continuousPlay: false,
    masterVolume: 1.0,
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
    pflDeviceId: 'default',
    tabs
  };
}

function getConfigPath() {
  return path.join(app.getPath('userData'), 'soundgrid-config.json');
}

function normalizePadItem(item) {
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
  return {
    sourceType: 'file',
    filePath: String(item.filePath),
    fileUrl: pathToFileURL(String(item.filePath)).href,
    name: String(item.name || path.basename(item.filePath, path.extname(item.filePath))).slice(0, 40),
    color: typeof item.color === 'string' ? item.color : '',
    volume: typeof item.volume === 'number' ? Math.max(0, Math.min(1, item.volume)) : 1,
    loop: Boolean(item.loop),
    cueIn: typeof item.cueIn === 'number' && item.cueIn >= 0 ? item.cueIn : 0,
    cueOut: typeof item.cueOut === 'number' && item.cueOut > 0 ? item.cueOut : 0,
    missing: !fs.existsSync(String(item.filePath))
  };
}

function stripTransientPadFields(pad) {
  if (!pad) return null;
  const { missing, ...rest } = pad;
  return rest;
}

function getDocumentsBackupDir() {
  const dir = path.join(app.getPath('documents'), 'SoundGrid');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getPlaylistsDir() {
  const dir = path.join(app.getPath('userData'), 'playlists');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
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

function parsePlaylistBackupContent(content, fallbackName) {
  const parsed = JSON.parse(content);
  if (!parsed || !Array.isArray(parsed.pads)) {
    return { error: 'Arquivo não é um backup válido do SoundGrid.' };
  }

  const pads = Array.from({ length: MAX_PAD_COUNT }, (_, idx) => normalizePadItem(parsed.pads[idx]));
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

function listSavedPlaylists() {
  const dirs = [getPlaylistsDir(), getDocumentsBackupDir()];
  const byId = new Map();

  for (const dir of dirs) {
    let files = [];
    try {
      files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    } catch {
      continue;
    }
    for (const file of files) {
      try {
        const fullPath = path.join(dir, file);
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        if (!parsed || !Array.isArray(parsed.pads)) continue;
        const rawName = String(parsed.playlistName || path.basename(file, '.json')).trim().slice(0, 40);
        const id = slugifyPlaylistId(rawName || path.basename(file, '.json'));
        const count = parsed.pads.filter(Boolean).length;
        // Prefer Documents\SoundGrid entry if present, or keep latest
        if (!byId.has(id) || dir === getDocumentsBackupDir()) {
          byId.set(id, {
            id,
            playlistName: rawName,
            count,
            exportedAt: parsed.exportedAt || ''
          });
        }
      } catch {
        // Skip malformed playlist files
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.playlistName.localeCompare(b.playlistName, 'pt-BR'));
}

function findSavedPlaylistFile(id) {
  const safeId = slugifyPlaylistId(id);
  const candidates = [
    path.join(getDocumentsBackupDir(), `${safeId}.json`),
    path.join(getPlaylistsDir(), `${safeId}.json`)
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }

  // Fallback: match by slugified playlistName/filename in both folders
  for (const dir of [getDocumentsBackupDir(), getPlaylistsDir()]) {
    try {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        const fullPath = path.join(dir, file);
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        const nameSlug = slugifyPlaylistId(parsed?.playlistName || path.basename(file, '.json'));
        if (nameSlug === safeId) return fullPath;
      }
    } catch {
      // Ignore folder read errors
    }
  }
  return null;
}

function isSafeChildPath(parentDir, targetPath) {
  const resolvedParent = path.resolve(parentDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedParent + path.sep);
}

async function indexFilesInDirectory(rootDir) {
  const map = new Map();
  const stack = [rootDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        const key = entry.name.toLowerCase();
        if (!map.has(key)) map.set(key, fullPath);
      }
    }
  }
  return map;
}

function normalizeConfig(raw) {
  const defaults = createDefaultConfig();
  const cfg = {
    ...defaults,
    ...(raw && typeof raw === 'object' ? raw : {}),
    padCount: raw?.padCount === 70 ? 70 : DEFAULT_PAD_COUNT,
    theme: ['dark', 'contrast', 'studio'].includes(raw?.theme) ? raw.theme : 'dark',
    boldFocus: raw?.boldFocus === 'title' ? 'title' : 'artist',
    randomColorsOnAdd: Boolean(raw?.randomColorsOnAdd),
    normalizeAudio: Boolean(raw?.normalizeAudio),
    keyboardShortcuts: raw?.keyboardShortcuts === undefined ? true : Boolean(raw.keyboardShortcuts),
    midiEnabled: Boolean(raw?.midiEnabled),
    liveLock: Boolean(raw?.liveLock),
    outputDeviceId: typeof raw?.outputDeviceId === 'string' && raw.outputDeviceId ? raw.outputDeviceId : 'default',
    pflDeviceId: typeof raw?.pflDeviceId === 'string' && raw.pflDeviceId ? raw.pflDeviceId : 'default',
    crossfadeEnabled: Boolean(raw?.crossfadeEnabled),
    crossfadeSeconds: [1, 2, 3, 5].includes(Number(raw?.crossfadeSeconds)) ? Number(raw.crossfadeSeconds) : 3,
    cuePointsEnabled: raw?.cuePointsEnabled === undefined ? true : Boolean(raw.cuePointsEnabled),
    duckingEnabled: Boolean(raw?.duckingEnabled),
    duckingPercent: [20, 35, 50, 70].includes(Number(raw?.duckingPercent)) ? Number(raw.duckingPercent) : 35,
    eqEnabled: Boolean(raw?.eqEnabled),
    eqBass: typeof raw?.eqBass === 'number' ? Math.max(-12, Math.min(12, raw.eqBass)) : 0,
    eqMid: typeof raw?.eqMid === 'number' ? Math.max(-12, Math.min(12, raw.eqMid)) : 0,
    eqTreble: typeof raw?.eqTreble === 'number' ? Math.max(-12, Math.min(12, raw.eqTreble)) : 0,
    enabledTabs: {
      ...defaults.enabledTabs,
      ...(raw?.enabledTabs || {})
    },
    tabs: { ...defaults.tabs }
  };

  // Ensure at least one tab is enabled
  const hasEnabled = TAB_IDS.some((id) => Boolean(cfg.enabledTabs[id]));
  if (!hasEnabled) {
    cfg.enabledTabs.musicas = true;
  }

  for (const id of TAB_IDS) {
    const arr = Array.isArray(raw?.tabs?.[id]) ? raw.tabs[id] : [];
    cfg.tabs[id] = Array.from({ length: MAX_PAD_COUNT }, (_, idx) => normalizePadItem(arr[idx]));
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

function loadConfig() {
  const configPath = getConfigPath();
  try {
    if (!fs.existsSync(configPath)) {
      const legacyConfigPath = path.join(app.getPath('appData'), 'pad-player-desktop', 'pad-player-config.json');
      if (fs.existsSync(legacyConfigPath)) {
        const legacyContent = fs.readFileSync(legacyConfigPath, 'utf8');
        const migrated = normalizeConfig(JSON.parse(legacyContent));
        saveConfig(migrated);
        return migrated;
      }
      const initial = createDefaultConfig();
      fs.writeFileSync(configPath, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const content = fs.readFileSync(configPath, 'utf8');
    return normalizeConfig(JSON.parse(content));
  } catch (err) {
    console.error('Erro ao carregar configuração:', err);
    return createDefaultConfig();
  }
}

let configWriteChain = Promise.resolve();
let tempWriteSeq = 0;

function writeConfigAtomicallySync(configPath, normalized) {
  const toPersist = {
    ...normalized,
    tabs: Object.fromEntries(
      TAB_IDS.map((id) => [
        id,
        normalized.tabs[id].map((pad) => {
          if (!pad) return null;
          const { missing, ...rest } = pad;
          return rest;
        })
      ])
    )
  };
  const tmpPath = `${configPath}.${process.pid}.${++tempWriteSeq}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(toPersist, null, 2), 'utf8');
  fs.renameSync(tmpPath, configPath);
}

function saveConfig(newConfig) {
  const configPath = getConfigPath();
  const normalized = normalizeConfig(newConfig);
  configWriteChain = configWriteChain
    .then(() => {
      writeConfigAtomicallySync(configPath, normalized);
    })
    .catch((err) => {
      console.error('Erro ao salvar configuração:', err);
    });
  return normalized;
}

function buildAudioMetadata(filePath) {
  return {
    filePath,
    fileUrl: pathToFileURL(filePath).href,
    defaultName: path.basename(filePath, path.extname(filePath)).slice(0, 40),
    missing: !fs.existsSync(filePath)
  };
}

let mainWindow = null;
let ytServer = null;
let ytHostUrl = '';

const YT_HOST_HTML = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8" /></head>
<body>
  <div id="players"></div>
  <script src="https://www.youtube.com/iframe_api"></script>
  <script>
    const players = new Map();
    let apiReady = Boolean(window.YT && window.YT.Player);
    const pendingCommands = [];

    function postToParent(payload) {
      window.parent.postMessage(payload, '*');
    }

    function flushPending() {
      while (pendingCommands.length > 0) {
        handleCommand(pendingCommands.shift());
      }
    }

    window.onYouTubeIframeAPIReady = () => {
      apiReady = true;
      postToParent({ type: 'yt-api-ready' });
      flushPending();
    };

    function destroyPlayer(playerId) {
      const entry = players.get(playerId);
      if (!entry) return;
      if (entry.timer) clearInterval(entry.timer);
      try {
        entry.yt?.stopVideo?.();
        entry.yt?.destroy?.();
      } catch {}
      entry.container?.remove();
      players.delete(playerId);
    }

    function handleCommand(data) {
      if (!data || !data.cmd) return;
      if (data.cmd === 'play') {
        destroyPlayer(data.playerId);
        const container = document.createElement('div');
        const mount = document.createElement('div');
        container.appendChild(mount);
        document.getElementById('players').appendChild(container);

        const entry = { yt: null, container, timer: null, loop: Boolean(data.loop) };
        players.set(data.playerId, entry);

        entry.yt = new YT.Player(mount, {
          width: '200',
          height: '200',
          videoId: data.videoId,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0
          },
          events: {
            onReady: (e) => {
              if (!players.has(data.playerId)) return;
              e.target.setVolume(Math.round((data.volume ?? 1) * 100));
              e.target.playVideo();
              entry.timer = setInterval(() => {
                if (!players.has(data.playerId)) return;
                const duration = e.target.getDuration?.() || 0;
                const current = e.target.getCurrentTime?.() || 0;
                postToParent({ type: 'yt-progress', playerId: data.playerId, duration, current });
              }, 300);
            },
            onStateChange: (e) => {
              if (!players.has(data.playerId)) return;
              if (e.data === YT.PlayerState.ENDED) {
                if (entry.loop) {
                  e.target.seekTo(0);
                  e.target.playVideo();
                  return;
                }
                destroyPlayer(data.playerId);
                postToParent({ type: 'yt-ended', playerId: data.playerId });
              }
            },
            onError: (e) => {
              if (!players.has(data.playerId)) return;
              destroyPlayer(data.playerId);
              postToParent({ type: 'yt-error', playerId: data.playerId, code: e.data });
            }
          }
        });
      } else if (data.cmd === 'setVolume') {
        const entry = players.get(data.playerId);
        if (entry?.yt && typeof entry.yt.setVolume === 'function') {
          entry.yt.setVolume(Math.round((data.volume ?? 1) * 100));
        }
      } else if (data.cmd === 'seekTo') {
        const entry = players.get(data.playerId);
        if (entry?.yt && typeof entry.yt.seekTo === 'function') {
          entry.yt.seekTo(Number(data.seconds) || 0, true);
        }
      } else if (data.cmd === 'pause') {
        const entry = players.get(data.playerId);
        entry?.yt?.pauseVideo?.();
      } else if (data.cmd === 'resume') {
        const entry = players.get(data.playerId);
        entry?.yt?.playVideo?.();
      } else if (data.cmd === 'stop') {
        destroyPlayer(data.playerId);
      }
    }

    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data || typeof data !== 'object' || !data.cmd) return;
      if (!apiReady && data.cmd === 'play') {
        pendingCommands.push(data);
        return;
      }
      handleCommand(data);
    });
  </script>
</body>
</html>`;

function startYouTubeHostServer() {
  return new Promise((resolve) => {
    ytServer = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(YT_HOST_HTML);
    });
    ytServer.listen(0, '127.0.0.1', () => {
      const addr = ytServer.address();
      ytHostUrl = `http://127.0.0.1:${addr.port}/yt-player.html`;
      resolve(ytHostUrl);
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#121418',
    autoHideMenuBar: true,
    title: 'SoundGrid',
    icon: path.join(__dirname, '../assets/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!String(targetUrl || '').startsWith('file://')) {
      event.preventDefault();
    }
  });

  mainWindow.maximize();
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(async () => {
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://*.youtube.com/*', 'https://*.youtube-nocookie.com/*', 'https://*.googlevideo.com/*'] },
    (details, callback) => {
      const headers = { ...details.requestHeaders };
      if (!headers.Referer || headers.Referer.startsWith('file://')) {
        headers.Referer = 'https://www.youtube.com/';
      }
      callback({ requestHeaders: headers });
    }
  );

  await startYouTubeHostServer();
  getDocumentsBackupDir();

  function sendUpdaterStatus(payload) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('updater:status', payload);
    }
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdaterStatus({ state: 'checking' });
  });
  autoUpdater.on('update-available', (info) => {
    sendUpdaterStatus({ state: 'available', version: info?.version || '' });
  });
  autoUpdater.on('update-not-available', (info) => {
    sendUpdaterStatus({ state: 'not-available', version: info?.version || app.getVersion() });
  });
  autoUpdater.on('download-progress', (progress) => {
    sendUpdaterStatus({ state: 'progress', percent: Math.round(progress?.percent || 0) });
  });
  autoUpdater.on('update-downloaded', (info) => {
    sendUpdaterStatus({ state: 'downloaded', version: info?.version || '' });
  });
  autoUpdater.on('error', (err) => {
    sendUpdaterStatus({ state: 'error', message: err?.message || 'Erro ao verificar atualizações.' });
  });

  ipcMain.handle('updater:get-version', () => ({
    version: app.getVersion(),
    isPackaged: app.isPackaged
  }));

  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      return { devMode: true, version: app.getVersion() };
    }
    try {
      await autoUpdater.checkForUpdates();
      return { started: true };
    } catch (err) {
      return { error: err?.message || 'Falha ao verificar atualizações.' };
    }
  });

  ipcMain.handle('updater:install', () => {
    if (app.isPackaged) {
      autoUpdater.quitAndInstall();
    }
  });

  ipcMain.handle('config:load', () => loadConfig());
  ipcMain.handle('config:save', (_event, cfg) => saveConfig(cfg));
  ipcMain.handle('yt:get-host-url', () => ytHostUrl);

  ipcMain.handle('dialog:pick-audio', async (_event, options) => {
    const allowMulti = Boolean(options?.multi);
    const result = await dialog.showOpenDialog(mainWindow, {
      title: allowMulti ? 'Selecionar músicas ou áudios' : 'Selecionar música ou áudio',
      properties: allowMulti ? ['openFile', 'multiSelections'] : ['openFile'],
      filters: [
        {
          name: 'Arquivos de Áudio',
          extensions: ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'webm', 'opus']
        },
        { name: 'Todos os arquivos', extensions: ['*'] }
      ]
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    if (allowMulti) {
      return result.filePaths.map(buildAudioMetadata);
    }
    return buildAudioMetadata(result.filePaths[0]);
  });

  ipcMain.handle('file:to-metadata', (_event, filePath) => {
    if (!filePath || typeof filePath !== 'string') return null;
    return buildAudioMetadata(filePath);
  });

  ipcMain.handle('app:open-data-folder', async () => {
    const folder = app.getPath('userData');
    await shell.openPath(folder);
    return folder;
  });

  ipcMain.handle('playlist:export', async (_event, payload) => {
    const rawName = String(payload?.playlistName || '').trim();
    const tabLabel = String(payload?.tabLabel || 'Playlist').replace(/[<>:"/\\|?*]+/g, '');
    const safePlaylistName = rawName.replace(/[<>:"/\\|?*]+/g, '').trim();
    const defaultName = safePlaylistName ? `${safePlaylistName}.json` : `SoundGrid - ${tabLabel}.json`;
    const backupDir = getDocumentsBackupDir();

    let targetPath = typeof payload?.targetPath === 'string' && payload.targetPath.trim() ? payload.targetPath.trim() : '';
    if (!targetPath) {
      if (payload?.silent) {
        targetPath = path.join(backupDir, defaultName);
      } else {
        const result = await dialog.showSaveDialog(mainWindow, {
          title: 'Salvar backup da playlist',
          defaultPath: path.join(backupDir, defaultName),
          filters: [{ name: 'Playlist SoundGrid (*.json)', extensions: ['json'] }]
        });
        if (result.canceled || !result.filePath) return { canceled: true };
        targetPath = result.filePath;
      }
    }

    const fallbackName = path.basename(targetPath, path.extname(targetPath));
    const backup = buildPlaylistBackupObject(payload, fallbackName);
    fs.writeFileSync(targetPath, JSON.stringify(backup, null, 2), 'utf8');
    return { canceled: false, filePath: targetPath };
  });

  ipcMain.handle('playlist:import', async () => {
    const backupDir = getDocumentsBackupDir();
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Carregar backup de playlist',
      defaultPath: backupDir,
      properties: ['openFile'],
      filters: [{ name: 'Playlist ou Pacote SoundGrid (*.json, *.zip)', extensions: ['json', 'zip'] }]
    });
    if (result.canceled || result.filePaths.length === 0) return { canceled: true };

    const pickedPath = result.filePaths[0];
    try {
      if (pickedPath.toLowerCase().endsWith('.zip')) {
        const pkgName = slugifyPlaylistId(path.basename(pickedPath, '.zip'));
        const extractDir = path.join(app.getPath('userData'), 'imported-packages', `${pkgName}-${Date.now()}`);
        fs.mkdirSync(extractDir, { recursive: true });

        const zip = new AdmZip(pickedPath);
        const entries = zip.getEntries();
        for (const entry of entries) {
          if (entry.isDirectory) continue;
          const destPath = path.resolve(extractDir, entry.entryName);
          if (!isSafeChildPath(extractDir, destPath)) {
            fs.rmSync(extractDir, { recursive: true, force: true });
            return { canceled: false, error: 'Pacote ZIP bloqueado por conter caminhos inseguros.' };
          }
          const ext = path.extname(entry.entryName).toLowerCase();
          if (entry.entryName !== 'playlist.json' && !ALLOWED_AUDIO_EXTS.has(ext)) {
            continue;
          }
          fs.mkdirSync(path.dirname(destPath), { recursive: true });
          fs.writeFileSync(destPath, entry.getData());
        }

        const jsonPath = path.join(extractDir, 'playlist.json');
        if (!fs.existsSync(jsonPath)) {
          return { canceled: false, error: 'Pacote ZIP inválido (playlist.json não encontrado).' };
        }
        const rawJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        if (Array.isArray(rawJson.pads)) {
          rawJson.pads = rawJson.pads.map((p) => {
            if (p && typeof p.bundledRelPath === 'string') {
              const absAudio = path.resolve(extractDir, p.bundledRelPath);
              if (isSafeChildPath(extractDir, absAudio) && ALLOWED_AUDIO_EXTS.has(path.extname(absAudio).toLowerCase())) {
                return { ...p, filePath: absAudio };
              }
              return null;
            }
            return p;
          });
        }
        const parsed = parsePlaylistBackupContent(JSON.stringify(rawJson), path.basename(pickedPath, '.zip'));
        if (parsed.error) return { canceled: false, error: parsed.error };
        return { canceled: false, filePath: pickedPath, ...parsed };
      }

      const content = fs.readFileSync(pickedPath, 'utf8');
      const fileBaseName = path.basename(pickedPath, path.extname(pickedPath));
      const parsed = parsePlaylistBackupContent(content, fileBaseName);
      if (parsed.error) return { canceled: false, error: parsed.error };
      return { canceled: false, filePath: pickedPath, ...parsed };
    } catch {
      return { canceled: false, error: 'Não foi possível ler o arquivo de backup.' };
    }
  });

  ipcMain.handle('playlist:export-zip', async (_event, payload) => {
    const rawName = String(payload?.playlistName || '').trim();
    const tabLabel = String(payload?.tabLabel || 'Playlist').replace(/[<>:"/\\|?*]+/g, '');
    const safeName = rawName.replace(/[<>:"/\\|?*]+/g, '').trim() || `SoundGrid - ${tabLabel}`;
    const backupDir = getDocumentsBackupDir();
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Exportar pacote completo com músicas (.zip)',
      defaultPath: path.join(backupDir, `${safeName}.zip`),
      filters: [{ name: 'Pacote ZIP (*.zip)', extensions: ['zip'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };

    const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'soundgrid-zip-'));
    const audioDir = path.join(stageDir, 'audio');
    fs.mkdirSync(audioDir, { recursive: true });

    try {
      const backup = buildPlaylistBackupObject(payload, safeName);
      let copiedFiles = 0;
      const usedNames = new Set();

      backup.pads = backup.pads.map((pad, idx) => {
        if (!pad || pad.sourceType === 'youtube' || !pad.filePath || !fs.existsSync(pad.filePath)) {
          return pad;
        }
        let base = path.basename(pad.filePath);
        if (usedNames.has(base.toLowerCase())) {
          const ext = path.extname(base);
          const stem = path.basename(base, ext);
          base = `${stem}-${idx + 1}${ext}`;
        }
        usedNames.add(base.toLowerCase());
        fs.copyFileSync(pad.filePath, path.join(audioDir, base));
        copiedFiles++;
        return { ...pad, bundledRelPath: path.join('audio', base) };
      });

      fs.writeFileSync(path.join(stageDir, 'playlist.json'), JSON.stringify(backup, null, 2), 'utf8');
      if (fs.existsSync(result.filePath)) fs.unlinkSync(result.filePath);

      const zip = new AdmZip();
      zip.addLocalFolder(stageDir);
      zip.writeZip(result.filePath);

      return { canceled: false, filePath: result.filePath, copiedFiles };
    } catch (err) {
      return { canceled: false, error: `Falha ao gerar pacote ZIP: ${err.message}` };
    } finally {
      fs.rmSync(stageDir, { recursive: true, force: true });
    }
  });

  ipcMain.handle('files:relocate-folder', async (_event, currentConfig) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Selecionar nova pasta das músicas',
      properties: ['openDirectory']
    });
    if (result.canceled || result.filePaths.length === 0) return { canceled: true };

    const fileIndex = await indexFilesInDirectory(result.filePaths[0]);
    const normalized = normalizeConfig(currentConfig);
    let updatedCount = 0;
    let remainingMissing = 0;

    for (const id of TAB_IDS) {
      normalized.tabs[id] = normalized.tabs[id].map((pad) => {
        if (!pad || pad.sourceType === 'youtube' || !pad.missing) return pad;
        const base = path.basename(pad.filePath).toLowerCase();
        const foundPath = fileIndex.get(base);
        if (foundPath && fs.existsSync(foundPath)) {
          updatedCount++;
          return {
            ...pad,
            filePath: foundPath,
            fileUrl: pathToFileURL(foundPath).href,
            missing: false
          };
        }
        remainingMissing++;
        return pad;
      });
    }

    const saved = saveConfig(normalized);
    return { canceled: false, updatedCount, remainingMissing, config: saved };
  });

  ipcMain.handle('playlists:list', () => listSavedPlaylists());

  ipcMain.handle('playlists:save-named', (_event, payload) => {
    const rawName = String(payload?.playlistName || '').trim();
    if (!rawName) return { error: 'Informe um nome para a playlist antes de salvar.' };
    const id = slugifyPlaylistId(rawName);
    const filePath = path.join(getPlaylistsDir(), `${id}.json`);
    const tmpPath = `${filePath}.tmp`;
    const backup = buildPlaylistBackupObject(payload, rawName);
    fs.writeFileSync(tmpPath, JSON.stringify(backup, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
    return { id, playlistName: backup.playlistName, list: listSavedPlaylists() };
  });

  ipcMain.handle('playlists:load-named', (_event, id) => {
    const filePath = findSavedPlaylistFile(id);
    if (!filePath || !fs.existsSync(filePath)) {
      return { error: 'Playlist salva não encontrada.' };
    }
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const parsed = parsePlaylistBackupContent(content, path.basename(filePath, '.json'));
      if (parsed.error) return parsed;
      const docDir = getDocumentsBackupDir();
      return {
        ...parsed,
        filePath: filePath.startsWith(docDir) ? filePath : ''
      };
    } catch {
      return { error: 'Não foi possível carregar a playlist salva.' };
    }
  });

  ipcMain.handle('playlists:delete-named', (_event, id) => {
    const safeId = slugifyPlaylistId(id);
    for (const dir of [getPlaylistsDir(), getDocumentsBackupDir()]) {
      try {
        const direct = path.join(dir, `${safeId}.json`);
        if (fs.existsSync(direct)) fs.unlinkSync(direct);
        const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
        for (const file of files) {
          const fullPath = path.join(dir, file);
          const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
          if (slugifyPlaylistId(parsed?.playlistName || path.basename(file, '.json')) === safeId) {
            fs.unlinkSync(fullPath);
          }
        }
      } catch {
        // Ignore delete errors
      }
    }
    return { list: listSavedPlaylists() };
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  if (ytServer) {
    ytServer.close();
    ytServer = null;
  }
});
