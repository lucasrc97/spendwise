// @vitest-environment node
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createStore, readLanguagePrefSync, writeJsonAtomic } from '../src/main/storage'
import { initialData } from '../src/renderer/src/state/reducer'

const tempDir = () => mkdtemp(join(tmpdir(), 'spendwise-test-'))

describe('main-process storage', () => {
  it('returns null when there is no file, then saves and loads', async () => {
    const store = createStore(await tempDir())
    expect(await store.load()).toEqual({ data: null })
    const data = initialData()
    await store.save(data)
    expect(await store.load()).toEqual({ data })
  })

  it('refuses to save invalid data', async () => {
    const store = createStore(await tempDir())
    await expect(store.save({ version: 1 })).rejects.toThrow()
  })

  it('keeps the last of several quick saves', async () => {
    const store = createStore(await tempDir())
    const a = initialData()
    const b = { ...a, settings: { ...a.settings, currency: 'USD' } }
    await Promise.all([store.save(a), store.save(b)])
    expect(JSON.parse(await readFile(store.file, 'utf8')).settings.currency).toBe('USD')
  })

  it('moves an unreadable file aside instead of losing it', async () => {
    const dir = await tempDir()
    const store = createStore(dir)
    await writeFile(store.file, '{ not json')
    const result = await store.load()
    expect(result.data).toBeNull()
    expect(result.recoveredFile).toMatch(/^spendwise-data\.json\.corrupt-\d+$/)
    expect(await readdir(dir)).toContain(result.recoveredFile)
  })

  it('moves aside valid JSON that is not SpendWise data', async () => {
    const dir = await tempDir()
    const store = createStore(dir)
    await writeFile(store.file, JSON.stringify({ hello: 'world' }))
    expect((await store.load()).recoveredFile).toBeDefined()
  })

  it('throws on I/O errors and leaves the file in place', async () => {
    const dir = await tempDir()
    const store = createStore(dir)
    await mkdir(store.file) // a directory where the file should be: EISDIR
    await expect(store.load()).rejects.toThrow()
    expect(await readdir(dir)).toEqual(['spendwise-data.json'])
  })

  it('removes the temporary file when the write fails', async () => {
    const dir = await tempDir()
    const target = join(dir, 'out.json')
    await mkdir(target) // rename onto a directory fails
    await expect(writeJsonAtomic(target, initialData())).rejects.toThrow()
    expect(await readdir(dir)).toEqual(['out.json'])
  })

  it('reads the language setting before startup, falling back to the system one', async () => {
    const dir = await tempDir()
    const file = join(dir, 'spendwise-data.json')
    expect(readLanguagePrefSync(file)).toBe('system')
    const data = initialData()
    await writeJsonAtomic(file, { ...data, settings: { ...data.settings, language: 'pt-BR' } })
    expect(readLanguagePrefSync(file)).toBe('pt-BR')
    await writeFile(file, '{ not json')
    expect(readLanguagePrefSync(file)).toBe('system')
  })
})
