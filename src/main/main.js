const { app, BrowserWindow, ipcMain, dialog, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const MAX_PAD_COUNT = 70;
const DEFAULT_PAD_COUNT = 35;
const TAB_IDS = ['musicas', 'sfx', 'fx', 'trilhas', 'vinhetas'];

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
    boldFocus: 'artist',
    randomColorsOnAdd: false,
    playlistNames: {},
    masterVolume: 1.0,
    fadeSeconds: 2,
    singleTrackOnMusicTabs: true,
    normalizeAudio: false,
    outputDeviceId: 'default',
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
    missing: !fs.existsSync(String(item.filePath))
  };
}

function stripTransientPadFields(pad) {
  if (!pad) return null;
  const { missing, ...rest } = pad;
  return rest;
}

function normalizeConfig(raw) {
  const defaults = createDefaultConfig();
  const cfg = {
    ...defaults,
    ...(raw && typeof raw === 'object' ? raw : {}),
    padCount: raw?.padCount === 70 ? 70 : DEFAULT_PAD_COUNT,
    boldFocus: raw?.boldFocus === 'title' ? 'title' : 'artist',
    randomColorsOnAdd: Boolean(raw?.randomColorsOnAdd),
    normalizeAudio: Boolean(raw?.normalizeAudio),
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
  for (const id of TAB_IDS) {
    const val = raw?.playlistNames?.[id];
    normalizedNames[id] = typeof val === 'string' ? val.trim().slice(0, 40) : '';
  }
  cfg.playlistNames = normalizedNames;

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

function saveConfig(newConfig) {
  const configPath = getConfigPath();
  const normalized = normalizeConfig(newConfig);
  // Strip transient `missing` flag before writing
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
  const tmpPath = `${configPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(toPersist, null, 2), 'utf8');
  fs.renameSync(tmpPath, configPath);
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
    const defaultName = safePlaylistName ? `${safePlaylistName}.json` : `SoundGrid-${tabLabel}-backup.json`;
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Salvar backup da playlist',
      defaultPath: defaultName,
      filters: [{ name: 'Playlist SoundGrid (*.json)', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };

    const pads = Array.isArray(payload?.pads)
      ? Array.from({ length: MAX_PAD_COUNT }, (_, idx) => stripTransientPadFields(normalizePadItem(payload.pads[idx])))
      : Array.from({ length: MAX_PAD_COUNT }, () => null);

    const backup = {
      app: 'SoundGrid',
      version: 1,
      exportedAt: new Date().toISOString(),
      tabId: String(payload?.tabId || 'musicas'),
      playlistName: rawName || path.basename(result.filePath, path.extname(result.filePath)),
      padCount: payload?.padCount === MAX_PAD_COUNT ? MAX_PAD_COUNT : DEFAULT_PAD_COUNT,
      order: Array.isArray(payload?.order) ? payload.order.filter((n) => Number.isInteger(n) && n >= 0 && n < MAX_PAD_COUNT) : [],
      pads
    };

    fs.writeFileSync(result.filePath, JSON.stringify(backup, null, 2), 'utf8');
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle('playlist:import', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Carregar backup de playlist',
      properties: ['openFile'],
      filters: [{ name: 'Playlist SoundGrid (*.json)', extensions: ['json'] }]
    });
    if (result.canceled || result.filePaths.length === 0) return { canceled: true };

    try {
      const content = fs.readFileSync(result.filePaths[0], 'utf8');
      const parsed = JSON.parse(content);
      if (!parsed || !Array.isArray(parsed.pads)) {
        return { canceled: false, error: 'Arquivo não é um backup válido do SoundGrid.' };
      }

      const pads = Array.from({ length: MAX_PAD_COUNT }, (_, idx) => normalizePadItem(parsed.pads[idx]));
      const hasHighPads = pads.slice(DEFAULT_PAD_COUNT).some(Boolean);
      const padCount = parsed.padCount === MAX_PAD_COUNT || hasHighPads ? MAX_PAD_COUNT : DEFAULT_PAD_COUNT;
      const order = Array.isArray(parsed.order)
        ? parsed.order.filter((n) => Number.isInteger(n) && n >= 0 && n < MAX_PAD_COUNT && Boolean(pads[n]))
        : [];

      const fileBaseName = path.basename(result.filePaths[0], path.extname(result.filePaths[0]));
      const playlistName =
        typeof parsed.playlistName === 'string' && parsed.playlistName.trim()
          ? parsed.playlistName.trim().slice(0, 40)
          : fileBaseName.slice(0, 40);

      return {
        canceled: false,
        filePath: result.filePaths[0],
        playlistName,
        pads,
        order,
        padCount
      };
    } catch (err) {
      return { canceled: false, error: 'Não foi possível ler o arquivo de backup.' };
    }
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
