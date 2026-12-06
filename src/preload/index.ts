import { contextBridge, ipcRenderer } from 'electron'
import type { AppData, SpendwiseApi } from '../shared/types'

const api: SpendwiseApi = {
  locale: String(ipcRenderer.sendSync('app:locale') ?? ''),
  load: () => ipcRenderer.invoke('data:load'),
  save: (data: AppData) => ipcRenderer.invoke('data:save', data),
  exportData: (data: AppData) => ipcRenderer.invoke('data:export', data),
  importData: () => ipcRenderer.invoke('data:import'),
  onFlushRequest(handler) {
    const listener = () => {
      handler().then(
        () => ipcRenderer.send('app:flush-done', true),
        () => ipcRenderer.send('app:flush-done', false),
      )
    }
    ipcRenderer.on('app:flush', listener)
    return () => {
      ipcRenderer.removeListener('app:flush', listener)
    }
  },
}

contextBridge.exposeInMainWorld('spendwise', api)
