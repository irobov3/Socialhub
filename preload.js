const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Accounts
  accounts: {
    list: () => ipcRenderer.invoke('accounts:list'),
    add: (data) => ipcRenderer.invoke('accounts:add', data),
    delete: (id) => ipcRenderer.invoke('accounts:delete', id),
    updateStatus: (id, status) => ipcRenderer.invoke('accounts:update-status', { id, status }),
  },
  // Posts
  posts: {
    list: () => ipcRenderer.invoke('posts:list'),
    create: (data) => ipcRenderer.invoke('posts:create', data),
    publish: (postId) => ipcRenderer.invoke('posts:publish', postId),
  },
  // Abuse Reports
  reports: {
    list: () => ipcRenderer.invoke('reports:list'),
    add: (data) => ipcRenderer.invoke('reports:add', data),
    updateStatus: (id, status) => ipcRenderer.invoke('reports:update-status', { id, status }),
    delete: (id) => ipcRenderer.invoke('reports:delete', id),
    openPlatformUrl: (platform, profile_url) => ipcRenderer.invoke('reports:open-platform-url', { platform, profile_url }),
  },
  // Settings
  settings: {
    get: (key) => ipcRenderer.invoke('settings:get', key),
    set: (key, value) => ipcRenderer.invoke('settings:set', { key, value }),
  },
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
});
