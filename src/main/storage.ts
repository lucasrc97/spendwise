import { promises as fs, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { parseAppData } from '@shared/validate'
import { DEFAULT_LANGUAGE, isLanguage } from '@shared/language'
import type { AppData, Language, LoadResult } from '@shared/types'

const MAX_FILE_BYTES = 20 * 1024 * 1024
const RENAME_RETRIES = 5
const RENAME_RETRY_MS = 100

export class FileTooLargeError extends Error {}

/** Bytes of a file the user picked, refused past 20 MB like the data file. */
export async function readSmallFile(path: string): Promise<Uint8Array> {
  const stat = await fs.stat(path)
  if (stat.size > MAX_FILE_BYTES) throw new FileTooLargeError('File is larger than 20 MB')
  return fs.readFile(path)
}

export async function readJsonFile(path: string): Promise<unknown> {
  const stat = await fs.stat(path)
  if (stat.size > MAX_FILE_BYTES) throw new FileTooLargeError('File is larger than 20 MB')
  return JSON.parse(await fs.readFile(path, 'utf8'))
}

/**
 * Reads only the language setting, synchronously, before the app is ready: Chromium's
 * language must be set before then. Anything unreadable means the default language.
 */
export function readLanguageSync(path: string): Language {
  try {
    if (statSync(path).size > MAX_FILE_BYTES) return DEFAULT_LANGUAGE
    const raw: unknown = JSON.parse(readFileSync(path, 'utf8'))
    const settings = (raw as { settings?: { language?: unknown } } | null)?.settings
    return isLanguage(settings?.language) ? settings.language : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Renames, retrying briefly when Windows reports the target as locked (antivirus, sync). */
async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(from, to)
      return
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (
        attempt >= RENAME_RETRIES ||
        (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')
      ) {
        throw err
      }
      await sleep(RENAME_RETRY_MS * (attempt + 1))
    }
  }
}

/** Writes through a temporary file and a rename, so a crash never leaves half a file. */
export async function writeJsonAtomic(path: string, data: AppData): Promise<void> {
  await fs.mkdir(dirname(path), { recursive: true })
  const tmp = `${path}.${process.pid}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
    await renameWithRetry(tmp, path)
  } catch (err) {
    await fs.unlink(tmp).catch(() => undefined)
    throw err
  }
}

export const dataFilePath = (dir: string) => join(dir, 'spendwise-data.json')

export function createStore(dir: string) {
  const file = dataFilePath(dir)
  let queue: Promise<void> = Promise.resolve()

  /** Keeps an unusable file aside so the next save cannot overwrite it. */
  async function moveAside(): Promise<string> {
    const backup = `${file}.corrupt-${Date.now()}`
    await fs.rename(file, backup)
    return backup
  }

  return {
    file,
    /**
     * Returns the saved data, or null data on first run. A file that is not valid
     * SpendWise JSON is moved aside and reported. Any other error (permissions, a
     * locked file, a file too large) is thrown and the file is left untouched.
     */
    async load(): Promise<LoadResult> {
      let raw: unknown
      try {
        raw = await readJsonFile(file)
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { data: null }
        if (!(err instanceof SyntaxError)) throw err
        return { data: null, recoveredFile: basename(await moveAside()) }
      }
      const data = parseAppData(raw)
      if (!data) return { data: null, recoveredFile: basename(await moveAside()) }
      return { data }
    },
    save(input: unknown): Promise<void> {
      const data = parseAppData(input)
      if (!data) return Promise.reject(new Error('Refused to save invalid data'))
      // Serialize writes so an older save never lands after a newer one.
      queue = queue.catch(() => undefined).then(() => writeJsonAtomic(file, data))
      return queue
    },
  }
}
