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
  getYouTubeHostUrl: () => ipcRenderer.invoke('yt:get-host-url'),
  exportPlaylist: (payload) => ipcRenderer.invoke('playlist:export', payload),
  importPlaylist: () => ipcRenderer.invoke('playlist:import')
});
