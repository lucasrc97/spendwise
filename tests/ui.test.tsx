import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { App } from '../src/renderer/src/App'
import { StoreProvider } from '../src/renderer/src/state/store'
import type { AppData, SpendwiseApi } from '../src/shared/types'
import { initialData } from '../src/renderer/src/state/reducer'
import { todayIso, addDays, startOfMonth, addMonths } from '../src/renderer/src/lib/dates'

function memoryApi(initial: AppData | null = null) {
  const state = { saved: initial as AppData | null }
  const api: SpendwiseApi = {
    load: async () => ({ data: state.saved }),
    save: async (d) => {
      state.saved = d
    },
    exportData: async () => true,
    importData: async () => null,
  }
  return { api, state }
}

async function expectNoAxeViolations(container: HTMLElement) {
  // Color contrast needs real layout; jsdom has none, so it is checked by hand instead.
  const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  const summary = result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
  expect(summary).toEqual([])
}

function seeded(): AppData {
  const today = todayIso()
  const start = startOfMonth(today)
  const end = addDays(addMonths(start, 1), -1)
  const prevStart = addMonths(start, -1)
  const d = initialData()
  const [food, bills] = d.categories
  return {
    ...d,
    wallets: [{ id: 'w1', name: 'Main', createdAt: '2026-01-01T00:00:00.000Z' }],
    periods: [
      { id: 'p0', walletId: 'w1', name: 'Previous', start: prevStart, end: addDays(start, -1) },
      { id: 'p1', walletId: 'w1', name: 'Current', start, end },
    ],
    transactions: [
      {
        id: 't1',
        walletId: 'w1',
        name: 'Groceries',
        description: 'Weekly',
        categoryId: food!.id,
        type: 'out',
        amount: 15000,
        date: start,
      },
      {
        id: 't2',
        walletId: 'w1',
        name: 'Power',
        description: '',
        categoryId: bills!.id,
        type: 'out',
        amount: 9000,
        date: start,
      },
      {
        id: 't3',
        walletId: 'w1',
        name: 'Salary',
        description: '',
        categoryId: d.categories[5]!.id,
        type: 'in',
        amount: 500000,
        date: start,
      },
      {
        id: 't4',
        walletId: 'w1',
        name: 'Old food',
        description: '',
        categoryId: food!.id,
        type: 'out',
        amount: 4000,
        date: prevStart,
      },
    ],
  }
}

const renderApp = (api: SpendwiseApi) =>
  render(
    <StoreProvider api={api}>
      <App />
    </StoreProvider>,
  )

describe('SpendWise UI', () => {
  it('creates a wallet, a period and a movement, and saves them', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi()
    const { container } = renderApp(api)

    await screen.findByRole('heading', { name: 'Welcome to SpendWise' })
    await expectNoAxeViolations(container)

    await user.click(screen.getByRole('button', { name: 'Create your first wallet' }))
    const walletDialog = screen.getByRole('dialog')
    await user.type(within(walletDialog).getByLabelText('Name'), 'Personal')
    await user.click(within(walletDialog).getByRole('button', { name: 'Add wallet' }))
    expect(await screen.findByRole('heading', { name: 'Personal', level: 1 })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add period' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add period' }))

    await user.click(screen.getByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Name'), 'Coffee')
    await user.type(within(dialog).getByLabelText(/Amount/), '4,50')
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))

    const table = await screen.findByRole('table', { name: /Movements in this period/ })
    expect(within(table).getByText('Coffee')).toBeInTheDocument()
    await waitFor(() => expect(state.saved?.transactions[0]?.amount).toBe(450))
    await expectNoAxeViolations(container)
  })

  it('shows form errors and keeps the dialog open', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
    expect(within(dialog).getByLabelText('Name')).toHaveFocus()
  })

  it('returns focus to the page heading when the opener is gone', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: /^Delete Groceries/ }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete movement' }),
    )
    expect(screen.getByRole('heading', { name: 'Main', level: 1 })).toHaveFocus()
  })

  it('refuses overlapping periods', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'New period' }))
    const dialog = screen.getByRole('dialog')
    const start = within(dialog).getByLabelText('Opening date')
    await user.clear(start)
    await user.type(start, startOfMonth(todayIso()))
    await user.click(within(dialog).getByRole('button', { name: 'Add period' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/overlap/)
  })

  it('shows period totals, the pie and its table, accessibly', async () => {
    const { api } = memoryApi(seeded())
    const { container } = renderApp(api)
    const tiles = await screen.findByRole('region', { name: 'Period totals' })
    expect(within(tiles).getByText(/5,000\.00/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Expenses by category, Current/ })).toBeInTheDocument()
    const catTable = screen.getByRole('table', { name: /Expenses by category, Current/ })
    expect(within(catTable).getByText('Food')).toBeInTheDocument()
    expect(within(catTable).getByText('Bills')).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })

  it('compares periods', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('radio', { name: 'Compare periods' }))
    expect(screen.getAllByRole('img', { name: /Expenses by category/ })).toHaveLength(2)
    expect(screen.getByRole('columnheader', { name: 'Change vs previous' })).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })

  it('changes the currency in settings', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Currency' }), 'USD')
    await waitFor(() => expect(state.saved?.settings.currency).toBe('USD'))
    await expectNoAxeViolations(container)
  })

  it('falls back to another wallet after deleting the open one', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.wallets.push({ id: 'w2', name: 'Savings', createdAt: '2026-01-01T00:00:00.000Z' })
    const { api } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Savings' }))
    await user.click(screen.getByRole('button', { name: 'Delete wallet' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete wallet' }),
    )
    expect(await screen.findByRole('heading', { name: 'Main', level: 1 })).toBeInTheDocument()
  })

  it('tells the user when the data file was moved aside', async () => {
    const { api } = memoryApi()
    api.load = async () => ({ data: null, recoveredFile: 'spendwise-data.json.corrupt-1' })
    renderApp(api)
    expect(await screen.findByRole('alert')).toHaveTextContent('spendwise-data.json.corrupt-1')
  })

  it('saves pending changes when asked before closing', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    let flush: (() => Promise<void>) | undefined
    api.onFlushRequest = (h) => {
      flush = h
      return () => undefined
    }
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Currency' }), 'EUR')
    await flush?.()
    expect(state.saved?.settings.currency).toBe('EUR')
  })

  it('shows an error screen when loading fails', async () => {
    const { api } = memoryApi()
    api.load = async () => {
      throw new Error('disk')
    }
    renderApp(api)
    expect(
      await screen.findByRole('heading', { name: 'Could not load your data' }),
    ).toBeInTheDocument()
  })

  it('asks to restart when the language changes, then saves it and restarts', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    let relaunched = 0
    api.relaunch = async () => {
      relaunched += 1
    }
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const select = screen.getByRole('combobox', { name: 'Language' })
    expect(select).toHaveValue('en')
    expect(screen.queryByRole('option', { name: 'System' })).not.toBeInTheDocument()

    await user.selectOptions(select, 'pt-BR')
    const dialog = screen.getByRole('dialog', { name: 'Restart required' })
    expect(dialog).toHaveTextContent('SpendWise needs to restart to change the language.')
    await expectNoAxeViolations(container)

    await user.click(within(dialog).getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(relaunched).toBe(1))
    expect(state.saved?.settings.language).toBe('pt-BR')
    expect(screen.getByRole('heading', { name: 'Configurações', level: 1 })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('pt-BR')
  })

  it('keeps the language when the restart is cancelled', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    let relaunched = false
    api.relaunch = async () => {
      relaunched = true
    }
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'pt-BR')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
    expect(relaunched).toBe(false)
  })

  it('formats dates in Portuguese when that language is saved', async () => {
    const data = seeded()
    data.settings.language = 'pt-BR'
    const { api } = memoryApi(data)
    renderApp(api)
    expect(await screen.findByRole('region', { name: 'Totais do período' })).toHaveTextContent(
      /Saldo em \d{1,2} de [a-zç]+\.? de \d{4}/,
    )
  })

  it('lets keyboard users move through languages and confirm with Enter', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    api.relaunch = async () => undefined
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const select = screen.getByRole('combobox', { name: 'Language' })
    // What a closed select does on Windows: an arrow key changes the value at once.
    fireEvent.keyDown(select, { key: 'ArrowDown' })
    fireEvent.change(select, { target: { value: 'pt-BR' } })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.keyDown(select, { key: 'Enter' })
    expect(screen.getByRole('dialog', { name: 'Restart required' })).toHaveAccessibleDescription(
      'SpendWise needs to restart to change the language.',
    )
  })

  it('starts in English on first run', async () => {
    const { api } = memoryApi()
    renderApp(api)
    expect(await screen.findByRole('heading', { name: 'Welcome to SpendWise' })).toBeInTheDocument()
  })

  it('keeps the old language when saving or restarting fails', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    let failSave = true
    const save = api.save
    api.save = async (d) => {
      if (failSave) throw new Error('disk')
      return save(d)
    }
    api.relaunch = async () => {
      throw new Error('no restart')
    }
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const choose = async () => {
      await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'pt-BR')
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'OK' }))
    }

    await choose()
    expect(await screen.findByRole('alert')).toHaveTextContent('did not restart')
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('en')

    failSave = false
    await choose()
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not restart')
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
    expect(state.saved?.settings.language).toBe('en')
  })
})

describe('Category names', () => {
  it('shows the starter categories in Portuguese, even from a file saved in English', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.settings.language = 'pt-BR'
    // As saved before 0.3.0: English names, no keys.
    data.categories = data.categories.map(({ id, name, color }) => ({ id, name, color }))
    data.categories.push({ id: 'mine', name: 'Academia', color: 3 })
    const { api } = memoryApi(data)
    renderApp(api)
    expect(await screen.findByRole('cell', { name: /Alimentação/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Configurações' }))
    expect(screen.getByRole('textbox', { name: 'Nome da categoria Alimentação' })).toHaveValue(
      'Alimentação',
    )
    expect(screen.getByRole('textbox', { name: 'Nome da categoria Salário' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Nome da categoria Academia' })).toBeInTheDocument()
  })
})
