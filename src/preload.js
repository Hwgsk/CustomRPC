const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('versions', {
    ping: () => ipcRenderer.invoke('ping'),
    setClientId: (clientId) => ipcRenderer.invoke('setClientId', clientId),
    readFile: () => ipcRenderer.invoke('readFile'),
    updateActivity: (settings) => ipcRenderer.invoke('updateActivity', settings),
    onRpcStatus: (callback) => {
        const listener = (_event, status) => callback(status)
        ipcRenderer.on('rpc-status', listener)
        return () => ipcRenderer.removeListener('rpc-status', listener)
    },
})