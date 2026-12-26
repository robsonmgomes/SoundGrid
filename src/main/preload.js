const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('padApi', {
  loadConfig: () => ipcRenderer.invoke('config:load'),
  saveConfig: (config) => ipcRenderer.invoke('config:save', config),
  pickAudioFile: (options) => ipcRenderer.invoke('dialog:pick-audio', options),
  getDroppedFileInfo: async (file) => {
    const filePath = webUtils.getPathForFile(file);
    if (!filePath) return null;
    return ipcRenderer.invoke('file:to-metadata', filePath);
  },
  openDataFolder: () => ipcRenderer.invoke('app:open-data-folder'),
  openLogsFolder: () => ipcRenderer.invoke('app:open-logs-folder'),
  logEvent: (level, scope, message, meta) => ipcRenderer.send('app:log', { level, scope, message, meta }),
  getYouTubeHostUrl: () => ipcRenderer.invoke('yt:get-host-url'),
  exportPlaylist: (payload) => ipcRenderer.invoke('playlist:export', payload),
  exportPlaylistZip: (payload) => ipcRenderer.invoke('playlist:export-zip', payload),
  importPlaylist: () => ipcRenderer.invoke('playlist:import'),
  relocateMissingFolder: (cfg) => ipcRenderer.invoke('files:relocate-folder', cfg),
  listSavedPlaylists: () => ipcRenderer.invoke('playlists:list'),
  saveNamedPlaylist: (payload) => ipcRenderer.invoke('playlists:save-named', payload),
  loadNamedPlaylist: (id) => ipcRenderer.invoke('playlists:load-named', id),
  deleteNamedPlaylist: (id) => ipcRenderer.invoke('playlists:delete-named', id),
  getAppVersionInfo: () => ipcRenderer.invoke('updater:get-version'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdateNow: () => ipcRenderer.invoke('updater:install'),
  onUpdaterStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  }
});
