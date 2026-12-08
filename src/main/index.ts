import { app, BrowserWindow, dialog, ipcMain, session, shell } from 'electron'
import { join } from 'node:path'
import { parseAppData } from '@shared/validate'
import { decodeOfx, parseOfx } from '@shared/ofx'
import { chromiumLang, isLanguage } from '@shared/language'
import type { Language, OfxOpenResult } from '@shared/types'
import { mainMessages } from './messages'
import {
  createStore,
  dataFilePath,
  readJsonFile,
  readLanguageSync,
  readSmallFile,
  writeJsonAtomic,
} from './storage'

let store: ReturnType<typeof createStore>
let mainWindow: BrowserWindow | null = null

const FLUSH_TIMEOUT_MS = 3000

// Chromium's language must be set before the app is ready; it gives the native date
// picker its format, so a new language setting takes effect for the picker on restart.
const launchLanguage: Language = readLanguageSync(dataFilePath(app.getPath('userData')))
app.commandLine.appendSwitch('lang', chromiumLang(launchLanguage))

/** Set by OK in the "Restart required" dialog; cleared if the user keeps the window open. */
let relaunchRequested = false

/** The language setting as last saved, for the dialogs shown here. */
let currentLanguage: Language = launchLanguage

const text = () => mainMessages(currentLanguage)

/**
 * Before the window closes, asks the page to save pending changes. If saving fails
 * or takes too long, the user chooses whether to close anyway.
 */
function guardClose(win: BrowserWindow): void {
  let allowClose = false
  let waiting = false
  win.on('close', (event) => {
    if (allowClose) return
    event.preventDefault()
    if (waiting) return
    waiting = true
    const finish = (ok: boolean) => {
      clearTimeout(timer)
      ipcMain.removeListener('app:flush-done', onDone)
      waiting = false
      if (!ok) {
        const t = text()
        const choice = dialog.showMessageBoxSync(win, {
          type: 'warning',
          buttons: [t.keepOpen, t.closeWithoutSaving],
          defaultId: 0,
          cancelId: 0,
          title: t.unsavedTitle,
          message: t.unsavedMessage,
          detail: t.unsavedDetail,
        })
        if (choice !== 1) {
          relaunchRequested = false
          return
        }
      }
      allowClose = true
      win.close()
    }
    const onDone = (e: Electron.IpcMainEvent, ok: unknown) => {
      if (e.sender === win.webContents) finish(ok === true)
    }
    ipcMain.on('app:flush-done', onDone)
    const timer = setTimeout(() => finish(false), FLUSH_TIMEOUT_MS)
    win.webContents.send('app:flush')
  })
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 380,
    minHeight: 500,
    title: 'SpendWise',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())
  guardClose(mainWindow)

  // The app never navigates away or opens windows; external http(s) links go to the browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== mainWindow?.webContents.getURL()) event.preventDefault()
  })

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devUrl) {
    void mainWindow.loadURL(devUrl)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function isFromMainWindow(event: Electron.IpcMainInvokeEvent): boolean {
  return mainWindow !== null && event.sender === mainWindow.webContents
}

function registerIpc(): void {
  ipcMain.handle('app:relaunch', (event) => {
    if (!isFromMainWindow(event)) throw new Error('Unauthorized sender')
    // Quitting closes the window, which saves pending changes first (guardClose). The
    // restart is scheduled only once the app really quits (will-quit).
    relaunchRequested = true
    app.quit()
  })

  ipcMain.handle('data:load', (event) => {
    if (!isFromMainWindow(event)) throw new Error('Unauthorized sender')
    return store.load()
  })

  ipcMain.handle('data:save', async (event, data: unknown) => {
    if (!isFromMainWindow(event)) throw new Error('Unauthorized sender')
    await store.save(data)
    const language = (data as { settings?: { language?: unknown } }).settings?.language
    if (isLanguage(language)) currentLanguage = language
  })

  ipcMain.handle('data:export', async (event, input: unknown) => {
    if (!isFromMainWindow(event) || !mainWindow) throw new Error('Unauthorized sender')
    const data = parseAppData(input)
    if (!data) throw new Error('Refused to export invalid data')
    const stamp = new Date().toISOString().slice(0, 10)
    const result = await dialog.showSaveDialog(mainWindow, {
      title: text().exportTitle,
      defaultPath: `spendwise-backup-${stamp}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (result.canceled || !result.filePath) return false
    await writeJsonAtomic(result.filePath, data)
    return true
  })

  ipcMain.handle('data:import', async (event) => {
    if (!isFromMainWindow(event) || !mainWindow) throw new Error('Unauthorized sender')
    const result = await dialog.showOpenDialog(mainWindow, {
      title: text().importTitle,
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    const path = result.filePaths[0]
    if (result.canceled || !path) return null
    try {
      return parseAppData(await readJsonFile(path))
    } catch {
      return null
    }
  })

  // Only the date, name, amount and direction of each line come back: account numbers and
  // transaction ids stay in this process and are dropped with the file's text.
  ipcMain.handle('ofx:open', async (event): Promise<OfxOpenResult> => {
    if (!isFromMainWindow(event) || !mainWindow) throw new Error('Unauthorized sender')
    const result = await dialog.showOpenDialog(mainWindow, {
      title: text().ofxTitle,
      properties: ['openFile'],
      filters: [{ name: text().ofxFilter, extensions: ['ofx', 'qfx'] }],
    })
    const path = result.filePaths[0]
    if (result.canceled || !path) return { status: 'cancelled' }
    try {
      const statement = parseOfx(decodeOfx(await readSmallFile(path)))
      return statement ? { status: 'ok', statement } : { status: 'invalid' }
    } catch {
      return { status: 'invalid' }
    }
  })
}

// One instance only: two processes would each write their own copy of the data file.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(() => {
    // The app needs no browser permission (camera, notifications, geolocation...).
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) =>
      callback(false),
    )
    session.defaultSession.setPermissionCheckHandler(() => false)
    store = createStore(app.getPath('userData'))
    registerIpc()
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('will-quit', () => {
    if (!relaunchRequested) return
    // The portable build runs from a temporary copy; restart the original file instead.
    const portable = process.env['PORTABLE_EXECUTABLE_FILE']
    app.relaunch(portable ? { execPath: portable } : undefined)
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
