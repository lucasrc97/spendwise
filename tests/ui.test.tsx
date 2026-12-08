import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { App } from '../src/renderer/src/App'
import { StoreProvider } from '../src/renderer/src/state/store'
import type { AppData, SpendwiseApi } from '../src/shared/types'
import type { OfxEntry } from '../src/shared/ofx'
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
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    const { container } = renderApp(api)
    const tiles = await screen.findByRole('region', { name: 'Period totals' })
    expect(within(tiles).getByText(/5,000\.00/)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Chart' }))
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

describe('Saved movements', () => {
  async function openNewMovement(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    return screen.getByRole('dialog', { name: 'Add movement' })
  }

  it('saves a movement for next time and fills in the next one from it', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    const { container } = renderApp(api)

    let dialog = await openNewMovement(user)
    await user.type(within(dialog).getByLabelText('Name'), 'Gym')
    await user.type(within(dialog).getByLabelText(/Amount/), '99,90')
    await user.selectOptions(within(dialog).getByLabelText('Category'), 'Leisure')
    await user.type(within(dialog).getByLabelText('Description (optional)'), 'Monthly plan')
    const box = within(dialog).getByRole('checkbox', { name: 'Save for next time' })
    expect(box).not.toBeChecked()
    await user.click(box)
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    await waitFor(() =>
      expect(state.saved?.savedExpenses).toEqual([
        expect.objectContaining({ name: 'Gym', amount: 9990, description: 'Monthly plan' }),
      ]),
    )

    dialog = await openNewMovement(user)
    const name = within(dialog).getByRole('combobox', { name: 'Name' })
    await user.type(name, 'gy')
    expect(name).toHaveAttribute('aria-expanded', 'true')
    const list = within(dialog).getByRole('listbox', { name: 'Saved movements' })
    expect(within(list).getAllByRole('option')).toHaveLength(1)
    await expectNoAxeViolations(container)

    await user.click(within(list).getByRole('option', { name: /Gym/ }))
    expect(name).toHaveValue('Gym')
    expect(within(dialog).getByLabelText(/Amount/)).toHaveValue('99.90')
    expect(within(dialog).getByLabelText('Category')).toHaveDisplayValue('Leisure')
    expect(within(dialog).getByLabelText('Description (optional)')).toHaveValue('Monthly plan')
    expect(name).toHaveAttribute('aria-expanded', 'false')
    expect(within(dialog).getByRole('status')).toHaveTextContent('Filled in from the saved "Gym".')
  })

  it('works with the keyboard, and Escape closes only the list', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.savedExpenses = [
      {
        id: 's1',
        name: 'Rent',
        description: '',
        categoryId: data.categories[1]!.id,
        type: 'out',
        amount: 120000,
      },
      {
        id: 's2',
        name: 'Bonus',
        description: 'Yearly',
        categoryId: data.categories[5]!.id,
        type: 'in',
        amount: 300000,
      },
    ]
    const { api } = memoryApi(data)
    renderApp(api)
    const dialog = await openNewMovement(user)
    const name = within(dialog).getByRole('combobox', { name: 'Name' })

    await user.type(name, 'n')
    const list = within(dialog).getByRole('listbox', { name: 'Saved movements' })
    expect(
      within(list)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([expect.stringContaining('Bonus'), expect.stringContaining('Rent')])
    await user.keyboard('{Escape}')
    expect(name).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('dialog', { name: 'Add movement' })).toBeInTheDocument()

    await user.keyboard('{ArrowDown}{ArrowDown}')
    const active = name.getAttribute('aria-activedescendant')
    expect(document.getElementById(active!)).toHaveTextContent('Rent')
    await user.keyboard('{Enter}')
    expect(name).toHaveValue('Rent')
    expect(within(dialog).getByLabelText(/Amount/)).toHaveValue('1200.00')
    expect(screen.getByRole('dialog', { name: 'Add movement' })).toBeInTheDocument()

    await user.clear(name)
    await user.type(name, 'bon')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(within(dialog).getByRole('radio', { name: 'Income (in)' })).toBeChecked()
  })

  it('tells the user a saved movement with the same name is replaced', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.savedExpenses = [
      {
        id: 's1',
        name: 'Rent',
        description: '',
        categoryId: data.categories[1]!.id,
        type: 'out',
        amount: 120000,
      },
    ]
    const { api, state } = memoryApi(data)
    renderApp(api)
    const dialog = await openNewMovement(user)
    await user.type(within(dialog).getByLabelText('Name'), 'rent')
    await user.type(within(dialog).getByLabelText(/Amount/), '1300')
    const box = within(dialog).getByRole('checkbox', { name: 'Save for next time' })
    await user.click(box)
    expect(box).toHaveAccessibleDescription('Replaces the saved "Rent".')
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    await waitFor(() =>
      expect(state.saved?.savedExpenses).toEqual([
        expect.objectContaining({ id: 's1', name: 'rent', amount: 130000 }),
      ]),
    )
  })

  it('does not suggest saved movements while editing one', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.savedExpenses = [
      {
        id: 's1',
        name: 'Groceries big',
        description: '',
        categoryId: data.categories[0]!.id,
        type: 'out',
        amount: 1000,
      },
    ]
    const { api } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: /^Edit Groceries/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit movement' })
    await user.type(within(dialog).getByLabelText('Name'), ' b')
    expect(within(dialog).queryByRole('combobox', { name: 'Name' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('lists saved movements in settings and deletes them', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.savedExpenses = [
      {
        id: 's1',
        name: 'Rent',
        description: 'Flat',
        categoryId: data.categories[1]!.id,
        type: 'out',
        amount: 120000,
      },
    ]
    const { api, state } = memoryApi(data)
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const section = screen.getByRole('region', { name: 'Saved movements' })
    const table = within(section).getByRole('table', { name: 'Saved movements, by name' })
    expect(within(table).getByText('Rent')).toBeInTheDocument()
    expect(within(table).getByText('Bills')).toBeInTheDocument()
    await expectNoAxeViolations(container)

    // The category is used by the saved movement: deleting it asks where its items go.
    await user.click(screen.getByRole('button', { name: 'Delete Bills' }))
    const ask = screen.getByRole('dialog', { name: 'Delete category?' })
    expect(ask).toHaveAccessibleDescription(
      '"Bills" is used by 1 movement and 1 saved movement. Choose the category that receives them.',
    )
    expect(within(ask).getByRole('combobox', { name: 'Move to' })).toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: 'Cancel' }))

    await user.click(within(section).getByRole('button', { name: 'Delete saved Rent' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete saved movement' }),
    )
    expect(within(section).getByText('No saved movements yet.')).toBeInTheDocument()
    expect(within(section).getByRole('status')).toHaveTextContent('Deleted the saved "Rent".')
    await waitFor(() => expect(state.saved?.savedExpenses).toEqual([]))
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

describe('Installments', () => {
  it('adds the first installment now and keeps the rest as a plan', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })

    const count = within(dialog).getByLabelText('Installments')
    expect(count).toHaveValue('1')
    expect(count).toHaveAccessibleDescription('Use 1 for a single payment.')
    await user.type(within(dialog).getByLabelText('Name'), 'Laptop')
    await user.type(within(dialog).getByLabelText(/Amount/), '1000')
    await user.clear(count)
    await user.type(count, '3')
    expect(within(dialog).getByLabelText(/Total amount/)).toHaveValue('1000')
    expect(count).toHaveAccessibleDescription(/^1 × R\$\s?333\.34 \+ 2 × R\$\s?333\.33$/)
    expect(
      within(dialog).getByText(/^With 2 or more installments, the first is added now/),
    ).toBeInTheDocument()
    await expectNoAxeViolations(container)
    await user.click(within(dialog).getByRole('checkbox', { name: 'Save for next time' }))
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))

    expect(
      await screen.findByText('Added "Laptop" (1/3). The other installments will show in Pending.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(state.saved?.transactions).toHaveLength(5))
    const plan = state.saved!.plans[0]!
    expect(plan).toEqual(
      expect.objectContaining({ kind: 'installments', name: 'Laptop', amount: 100000, count: 3 }),
    )
    expect(state.saved!.transactions[4]).toEqual(
      expect.objectContaining({
        name: 'Laptop (1/3)',
        amount: 33334,
        date: plan.start,
        planId: plan.id,
        occurrence: 0,
      }),
    )
    expect(state.saved?.savedExpenses).toEqual([
      expect.objectContaining({ name: 'Laptop', amount: 100000, installments: 3 }),
    ])
  })

  it('refuses an invalid count or an amount too small to split', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })
    await user.type(within(dialog).getByLabelText('Name'), 'Gum')
    await user.type(within(dialog).getByLabelText(/Amount/), '0,02')
    const count = within(dialog).getByLabelText('Installments')
    await user.clear(count)
    await user.type(count, '0')
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    expect(count).toHaveAccessibleDescription(/Enter a whole number from 1 to 120\./)
    expect(count).toHaveFocus()
    await user.clear(count)
    await user.type(count, '3')
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    expect(count).toHaveAccessibleDescription('The amount is too small for 3 installments.')
    expect(screen.getByRole('dialog', { name: 'Add movement' })).toBeInTheDocument()
  })

  it('has no installments field when editing a movement', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: /^Edit Groceries/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit movement' })
    expect(within(dialog).queryByLabelText('Installments')).not.toBeInTheDocument()
  })
})

describe('Editing saved movements', () => {
  function withSaved(): AppData {
    const data = seeded()
    data.savedExpenses = [
      {
        id: 's1',
        name: 'Rent',
        description: 'Flat',
        categoryId: data.categories[1]!.id,
        type: 'out',
        amount: 120000,
      },
      { id: 's2', name: 'Phone', description: '', type: 'out', amount: 5000 },
    ]
    return data
  }

  it('edits a saved movement and leaves fields empty', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(withSaved())
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const section = screen.getByRole('region', { name: 'Saved movements' })
    await user.click(within(section).getByRole('button', { name: 'Edit saved Rent' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit saved movement' })
    await expectNoAxeViolations(container)

    await user.clear(within(dialog).getByLabelText(/Total amount .*optional/))
    await user.selectOptions(within(dialog).getByLabelText('Category (optional)'), 'None')
    await user.clear(within(dialog).getByLabelText('Description (optional)'))
    await user.type(within(dialog).getByLabelText('Installments (optional)'), '12')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(section).getByRole('status')).toHaveTextContent('Updated the saved "Rent".')
    await waitFor(() =>
      expect(state.saved?.savedExpenses[0]).toEqual({
        id: 's1',
        name: 'Rent',
        description: '',
        type: 'out',
        installments: 12,
      }),
    )
    const row = within(section).getByRole('row', { name: /Rent/ })
    expect(within(row).getAllByText('Not set')).toHaveLength(2)
    expect(within(row).getByText('12×')).toBeInTheDocument()
  })

  it('refuses a name another saved movement uses', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(withSaved())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('button', { name: 'Edit saved Rent' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit saved movement' })
    const name = within(dialog).getByLabelText('Name')
    await user.clear(name)
    await user.type(name, ' phone ')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(name).toHaveAccessibleDescription('A saved movement with this name already exists.')
  })

  it('fills in only the fields a saved movement has', async () => {
    const user = userEvent.setup()
    const data = withSaved()
    data.savedExpenses = [{ id: 's1', name: 'Rent', description: '', type: 'out', installments: 2 }]
    const { api } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })
    await user.type(within(dialog).getByLabelText(/Amount/), '50')
    await user.type(within(dialog).getByLabelText('Description (optional)'), 'March')
    await user.selectOptions(within(dialog).getByLabelText('Category'), 'Transport')
    await user.type(within(dialog).getByLabelText('Name'), 're')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Rent')
    expect(within(dialog).getByLabelText(/Total amount/)).toHaveValue('50')
    expect(within(dialog).getByLabelText('Description (optional)')).toHaveValue('March')
    expect(within(dialog).getByLabelText('Category')).toHaveDisplayValue('Transport')
    expect(within(dialog).getByLabelText('Installments')).toHaveValue('2')
  })
})

describe('Movement dates', () => {
  it('refuses a date outside the period and keeps the dialog open', async () => {
    const user = userEvent.setup()
    const data = seeded()
    const { api, state } = memoryApi(data)
    renderApp(api)
    const current = data.periods[1]!
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })
    const date = within(dialog).getByLabelText('Date')
    expect(date).toHaveAttribute('min', current.start)
    expect(date).toHaveAttribute('max', current.end)

    await user.type(within(dialog).getByLabelText('Name'), 'Late bill')
    await user.type(within(dialog).getByLabelText(/Amount/), '10')
    fireEvent.change(date, { target: { value: addDays(current.end, 1) } })
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))

    expect(screen.getByRole('dialog', { name: 'Add movement' })).toBeInTheDocument()
    expect(date).toHaveAccessibleDescription(/^Choose a date in this period: .+\.$/)
    expect(date).toHaveFocus()
    expect(state.saved?.transactions ?? data.transactions).toHaveLength(4)

    fireEvent.change(date, { target: { value: current.end } })
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const table = screen.getByRole('table', { name: /Movements in this period/ })
    expect(within(table).getByText('Late bill')).toBeInTheDocument()
  })

  it('checks only the first installment against the period', async () => {
    const user = userEvent.setup()
    const data = seeded()
    const { api, state } = memoryApi(data)
    renderApp(api)
    const current = data.periods[1]!
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })
    await user.type(within(dialog).getByLabelText('Name'), 'Sofa')
    await user.type(within(dialog).getByLabelText(/Amount/), '900')
    const count = within(dialog).getByLabelText('Installments')
    await user.clear(count)
    await user.type(count, '3')
    fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: current.start } })
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(state.saved?.transactions).toHaveLength(5))
    expect(state.saved!.plans[0]!.start).toBe(current.start)
  })

  it('refuses moving an edited movement out of the period', async () => {
    const user = userEvent.setup()
    const data = seeded()
    const { api } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: /^Edit Groceries/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit movement' })
    const date = within(dialog).getByLabelText('Date')
    fireEvent.change(date, { target: { value: addDays(data.periods[1]!.start, -1) } })
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('dialog', { name: 'Edit movement' })).toBeInTheDocument()
    expect(date).toHaveAccessibleDescription(/^Choose a date in this period/)
  })
})

describe('Stable layout', () => {
  it('shows movements and the chart in tabs, usable with the keyboard', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    const { container } = renderApp(api)
    const list = await screen.findByRole('tablist', { name: 'Period details' })
    const [movements, pending, chart] = within(list).getAllByRole('tab')
    expect(pending).toHaveTextContent('Pending')
    expect(movements).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: 'Movements' })).toContainElement(
      screen.getByRole('table', { name: /Movements in this period/ }),
    )
    expect(screen.queryByRole('img', { name: /by category/ })).not.toBeInTheDocument()
    // The expenses/income switch belongs to the chart.
    expect(screen.queryByRole('radio', { name: 'Income' })).not.toBeInTheDocument()

    movements!.focus()
    await user.keyboard('{ArrowRight}')
    expect(pending).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(chart).toHaveFocus()
    expect(chart).toHaveAttribute('aria-selected', 'true')
    const panel = screen.getByRole('tabpanel', { name: 'Chart' })
    expect(within(panel).getByRole('img', { name: /Expenses by category/ })).toBeInTheDocument()
    await user.click(within(panel).getByRole('radio', { name: 'Income' }))
    expect(within(panel).getByRole('img', { name: /Income by category/ })).toBeInTheDocument()
    expect(
      screen.queryByRole('table', { name: /Movements in this period/ }),
    ).not.toBeInTheDocument()
    await expectNoAxeViolations(container)

    chart!.focus()
    await user.keyboard('{Home}')
    expect(movements).toHaveFocus()
    await user.keyboard('{End}')
    expect(chart).toHaveFocus()
  })

  it('keeps a line for each field message, and an error takes the hint’s place', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })
    const date = within(dialog).getByLabelText('Date')
    // No message yet, but its line is already there.
    expect(date.closest('.field')!.querySelector('.field-msg')).toBeEmptyDOMElement()

    const amount = within(dialog).getByLabelText(/Amount/)
    expect(amount).toHaveAccessibleDescription('Use . or , for decimals')
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    expect(amount).toHaveAccessibleDescription(/^Enter an amount greater than zero/)
    expect(amount.closest('.field')!.querySelectorAll('.field-msg')).toHaveLength(1)
  })

  it('keeps the place of the new category field while it is hidden', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })
    const input = within(dialog).getByLabelText('New category name')
    expect(input).toBeDisabled()
    expect(input.closest('.keep-space')).not.toBeNull()
    await user.selectOptions(within(dialog).getByLabelText('Category'), '+ New category…')
    expect(input).toBeEnabled()
    expect(input.closest('.keep-space')).toBeNull()
  })

  it('floats the saved-movement suggestions over the form', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.savedExpenses = [{ id: 's1', name: 'Rent', description: '', type: 'out', amount: 100 }]
    const { api } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })
    await user.type(within(dialog).getByLabelText('Name'), 'r')
    const list = within(dialog).getByRole('listbox', { name: 'Saved movements' })
    expect(list.parentElement).toHaveClass('combo')
    expect(list).toHaveClass('combo-list')
  })

  it('shows a category rename error under the table, linked to its field', async () => {
    const user = userEvent.setup()
    const { api } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const input = screen.getByRole('textbox', { name: 'Name of category Food' })
    await user.clear(input)
    await user.type(input, 'bills{Enter}')
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Name already used.')
    expect(input).toHaveAccessibleDescription('Name already used.')
    expect(input.closest('tr')).not.toContainElement(alert)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the installment split when editing a saved movement', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.savedExpenses = [
      { id: 's1', name: 'TV', description: '', type: 'out', amount: 100000, installments: 3 },
    ]
    const { api } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('button', { name: 'Edit saved TV' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit saved movement' })
    const count = within(dialog).getByLabelText('Installments (optional)')
    expect(count).toHaveAccessibleDescription(/^1 × R\$\s?333\.34 \+ 2 × R\$\s?333\.33$/)
    await user.clear(count)
    await user.type(count, '4')
    expect(count).toHaveAccessibleDescription(/^4 × R\$\s?250\.00$/)
    await user.clear(within(dialog).getByLabelText(/Total amount/))
    expect(count).toHaveAccessibleDescription('Leave empty or 1 for a single payment.')
  })
})

describe('Pending charges', () => {
  /** A plan started in the previous period, with its first occurrence already added. */
  function withPlan(kind: 'installments' | 'repeat', startOffsetDays = 9): AppData {
    const data = seeded()
    const prev = data.periods[0]!
    const start = addDays(prev.start, startOffsetDays)
    const plan: AppData['plans'][number] = {
      id: 'pl1',
      walletId: 'w1',
      name: kind === 'repeat' ? 'Rent' : 'TV',
      description: '',
      categoryId: data.categories[1]!.id,
      type: 'out',
      kind,
      amount: kind === 'repeat' ? 120000 : 90000,
      ...(kind === 'installments' && { count: 3 }),
      start,
    }
    data.plans = [plan]
    data.transactions.push({
      id: 'first',
      walletId: 'w1',
      name: kind === 'repeat' ? 'Rent' : 'TV (1/3)',
      description: '',
      categoryId: plan.categoryId,
      type: 'out',
      amount: kind === 'repeat' ? 120000 : 30000,
      date: start,
      planId: 'pl1',
      occurrence: 0,
    })
    return data
  }

  it('lists what is due in the period and adds it on the due date or the first day', async () => {
    const user = userEvent.setup()
    const data = withPlan('installments')
    const current = data.periods[1]!
    const due = addMonths(data.plans[0]!.start, 1)
    const { api, state } = memoryApi(data)
    const { container } = renderApp(api)

    const tab = await screen.findByRole('tab', { name: 'Pending (1)' })
    await user.click(tab)
    const panel = screen.getByRole('tabpanel', { name: 'Pending (1)' })
    const item = within(panel).getByRole('listitem')
    expect(item).toHaveTextContent('TV (2/3)')
    expect(item).toHaveTextContent(/Due /)
    expect(item).not.toHaveTextContent('Overdue')
    await expectNoAxeViolations(container)

    await user.click(within(item).getByRole('button', { name: /^Add TV \(2\/3\) on the due date/ }))
    expect(await screen.findByText(/^Added "TV \(2\/3\)" on /)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Pending' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('tabpanel')).getByText('Nothing pending in this period.'),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(state.saved?.transactions.at(-1)).toEqual(
        expect.objectContaining({ name: 'TV (2/3)', amount: 30000, date: due, occurrence: 1 }),
      ),
    )
    expect(due >= current.start && due <= current.end).toBe(true)
  })

  it('marks overdue occurrences and offers only the first day for them', async () => {
    const user = userEvent.setup()
    // Started a month before the previous period: one occurrence is overdue.
    const data = withPlan('repeat', -25)
    const current = data.periods[1]!
    const { api, state } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('tab', { name: 'Pending (2)' }))
    const [overdue, onTime] = within(screen.getByRole('tabpanel')).getAllByRole('listitem')
    expect(overdue).toHaveTextContent('Every month')
    expect(overdue).toHaveTextContent('Overdue')
    expect(within(overdue!).queryByRole('button', { name: /due date/ })).not.toBeInTheDocument()
    expect(onTime).not.toHaveTextContent('Overdue')

    await user.click(within(overdue!).getByRole('button', { name: /^Add Rent on the first day/ }))
    await waitFor(() =>
      expect(state.saved?.transactions.at(-1)).toEqual(
        expect.objectContaining({ name: 'Rent', date: current.start, occurrence: 1 }),
      ),
    )
    expect(screen.getByRole('tab', { name: 'Pending (1)' })).toBeInTheDocument()
  })

  it('stops a charge so nothing more is pending', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(withPlan('repeat'))
    renderApp(api)
    await user.click(await screen.findByRole('tab', { name: 'Pending (1)' }))
    const table = screen.getByRole('table', { name: 'Active installments and monthly charges' })
    expect(within(table).getByText('Every month')).toBeInTheDocument()
    expect(within(table).queryByRole('button', { name: /Pay off/ })).not.toBeInTheDocument()
    await user.click(within(table).getByRole('button', { name: 'Stop charge Rent' }))
    const dialog = screen.getByRole('dialog', { name: 'Stop this charge?' })
    expect(dialog).toHaveAccessibleDescription(/will be cancelled/)
    await user.click(within(dialog).getByRole('button', { name: 'Stop charge' }))
    expect(await screen.findByText('Stopped the charge "Rent".')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Pending' })).toBeInTheDocument()
    expect(screen.getByText(/^No active charges/)).toBeInTheDocument()
    await waitFor(() => expect(state.saved?.plans[0]?.cancelled).toBe(true))
    // Movements already added stay.
    expect(state.saved?.transactions.some((t) => t.id === 'first')).toBe(true)
  })

  it('pays off the remaining installments on one date', async () => {
    const user = userEvent.setup()
    const data = withPlan('installments')
    const current = data.periods[1]!
    const { api, state } = memoryApi(data)
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('tab', { name: 'Pending (1)' }))
    const table = screen.getByRole('table', { name: 'Active installments and monthly charges' })
    expect(within(table).getByText('1 of 3')).toBeInTheDocument()
    await user.click(
      within(table).getByRole('button', { name: 'Pay off the remaining installments of TV' }),
    )
    const dialog = screen.getByRole('dialog', { name: 'Pay off remaining installments' })
    expect(dialog).toHaveTextContent(/Adds the 2 remaining installments \(R\$\s?600\.00\)/)
    await expectNoAxeViolations(container)
    const date = within(dialog).getByLabelText('Date')
    fireEvent.change(date, { target: { value: addDays(current.end, 1) } })
    await user.click(within(dialog).getByRole('button', { name: 'Add installments' }))
    expect(date).toHaveAccessibleDescription(/^Choose a date in this period/)
    fireEvent.change(date, { target: { value: current.start } })
    await user.click(within(dialog).getByRole('button', { name: 'Add installments' }))
    expect(
      await screen.findByText('Added the 2 remaining installments of "TV".'),
    ).toBeInTheDocument()
    await waitFor(() => expect(state.saved?.transactions).toHaveLength(7))
    expect(state.saved!.transactions.slice(-2).map((t) => [t.name, t.date])).toEqual([
      ['TV (2/3)', current.start],
      ['TV (3/3)', current.start],
    ])
    expect(screen.getByText(/^No active charges/)).toBeInTheDocument()
  })

  it('creates a monthly charge from the movement form', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Add movement' }))
    const dialog = screen.getByRole('dialog', { name: 'Add movement' })
    await user.type(within(dialog).getByLabelText('Name'), 'Gym')
    await user.type(within(dialog).getByLabelText(/Amount/), '99,90')
    const count = within(dialog).getByLabelText('Installments')
    const repeat = within(dialog).getByRole('checkbox', { name: 'Repeat every month' })
    expect(repeat).toHaveAccessibleDescription(/every month until you stop it/)
    await user.click(repeat)
    expect(count).toBeDisabled()
    expect(count).toHaveAccessibleDescription('Not used with "Repeat every month".')
    await user.click(within(dialog).getByRole('button', { name: 'Add movement' }))
    expect(
      await screen.findByText(
        'Added "Gym". It will show in Pending every month until you stop it.',
      ),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(state.saved?.plans).toEqual([
        expect.objectContaining({ kind: 'repeat', name: 'Gym', amount: 9990 }),
      ]),
    )
    expect(state.saved!.plans[0]!.count).toBeUndefined()
    expect(state.saved!.transactions.at(-1)).toEqual(
      expect.objectContaining({ name: 'Gym', planId: state.saved!.plans[0]!.id, occurrence: 0 }),
    )
  })

  it('keeps an edited plan movement linked to its occurrence', async () => {
    const user = userEvent.setup()
    const data = withPlan('installments')
    data.transactions.push({
      id: 'second',
      walletId: 'w1',
      name: 'TV (2/3)',
      description: '',
      categoryId: data.categories[1]!.id,
      type: 'out',
      amount: 30000,
      date: data.periods[1]!.start,
      planId: 'pl1',
      occurrence: 1,
    })
    const { api, state } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: /^Edit TV \(2\/3\)/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit movement' })
    expect(
      within(dialog).queryByRole('checkbox', { name: 'Repeat every month' }),
    ).not.toBeInTheDocument()
    const amount = within(dialog).getByLabelText(/Amount/)
    await user.clear(amount)
    await user.type(amount, '310')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(state.saved?.transactions.find((t) => t.id === 'second')).toEqual(
        expect.objectContaining({ amount: 31000, planId: 'pl1', occurrence: 1 }),
      ),
    )
  })
})

describe('Category details', () => {
  it('edits a description in its own dialog and shows it as help in the movement form', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('button', { name: 'Edit description of Food' }))
    const dialog = screen.getByRole('dialog', { name: 'Description of Food' })
    const box = within(dialog).getByRole('textbox', { name: 'Description' })
    expect(box).toHaveFocus()
    await user.type(box, 'Groceries, bakery and delivery')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() =>
      expect(state.saved?.categories[0]?.description).toBe('Groceries, bakery and delivery'),
    )
    const help = screen.getByRole('button', { name: 'Description of Food' })
    expect(help).toHaveAccessibleDescription('Groceries, bakery and delivery')
    await expectNoAxeViolations(container)

    // In the movement form the help follows the chosen category.
    await user.click(screen.getByRole('button', { name: 'Main' }))
    await user.click(screen.getByRole('button', { name: 'Add movement' }))
    const form = screen.getByRole('dialog', { name: 'Add movement' })
    await user.selectOptions(within(form).getByLabelText('Category'), 'Food')
    const tip = within(form).getByRole('button', { name: 'Description of Food' })
    expect(tip).toHaveAccessibleDescription('Groceries, bakery and delivery')
    expect(within(form).queryByRole('tooltip')).not.toBeInTheDocument()
    await user.hover(tip)
    expect(within(form).getByRole('tooltip')).toHaveTextContent('Groceries, bakery and delivery')
    // Escape closes the bubble but not the dialog around it.
    await user.keyboard('{Escape}')
    expect(within(form).queryByRole('tooltip')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Add movement' })).toBeInTheDocument()
    await user.selectOptions(within(form).getByLabelText('Category'), 'Bills')
    expect(within(form).queryByRole('button', { name: /^Description of/ })).not.toBeInTheDocument()
  })

  it('removes a description saved empty', async () => {
    const user = userEvent.setup()
    const data = seeded()
    data.categories[0] = { ...data.categories[0]!, description: 'Old text' }
    const { api, state } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('button', { name: 'Edit description of Food' }))
    const dialog = screen.getByRole('dialog', { name: 'Description of Food' })
    await user.clear(within(dialog).getByRole('textbox', { name: 'Description' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Description of "Food" removed.')).toBeInTheDocument()
    await waitFor(() => expect(state.saved?.categories[0]).not.toHaveProperty('description'))
  })

  it('picks a custom color by hex code and goes back to a palette color', async () => {
    const user = userEvent.setup()
    const { api, state } = memoryApi(seeded())
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    const hex = screen.getByRole('textbox', { name: 'Hex code for Food' })
    expect(hex).toBeDisabled()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Color for Food' }), 'Custom…')
    expect(hex).toBeEnabled()
    await user.clear(hex)
    await user.type(hex, 'zz{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent('Use a hex code such as #1a2b3c.')
    expect(hex).toHaveAttribute('aria-invalid', 'true')
    expect(hex).toHaveAccessibleDescription('Use a hex code such as #1a2b3c.')
    await user.clear(hex)
    await user.type(hex, 'F0A{Enter}')
    expect(hex).toHaveValue('#ff00aa')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await waitFor(() => expect(state.saved?.categories[0]?.customColor).toBe('#ff00aa'))
    expect(screen.getByLabelText('Pick a color for Food')).toHaveValue('#ff00aa')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Color for Food' }), 'Violet')
    await waitFor(() => expect(state.saved?.categories[0]).not.toHaveProperty('customColor'))
    expect(state.saved?.categories[0]?.color).toBe(6)
    expect(hex).toBeDisabled()
  })

  it('deletes a category in use by moving its items to another one', async () => {
    const user = userEvent.setup()
    const data = seeded()
    const [food, bills] = data.categories
    data.savedExpenses = [
      { id: 's1', name: 'Snack', description: '', categoryId: food!.id, type: 'out' },
    ]
    const { api, state } = memoryApi(data)
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('button', { name: 'Delete Food' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete category?' })
    expect(dialog).toHaveAccessibleDescription(
      '"Food" is used by 2 movements and 1 saved movement. Choose the category that receives them.',
    )
    await expectNoAxeViolations(container)
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Move to' }), 'Bills')
    await user.click(within(dialog).getByRole('button', { name: 'Move and delete' }))
    expect(screen.getByText('Deleted "Food"; its items moved to "Bills".')).toBeInTheDocument()
    await waitFor(() => expect(state.saved?.categories.some((c) => c.id === food!.id)).toBe(false))
    const moved = state.saved!.transactions.filter((t) => ['t1', 't4'].includes(t.id))
    expect(moved.map((t) => t.categoryId)).toEqual([bills!.id, bills!.id])
    expect(state.saved!.savedExpenses[0]!.categoryId).toBe(bills!.id)
  })

  it('cannot delete the only category while it is in use', async () => {
    const user = userEvent.setup()
    const data = seeded()
    const food = data.categories[0]!
    data.categories = [food]
    data.transactions = data.transactions
      .filter((t) => t.categoryId === food.id)
      .map((t) => ({ ...t, categoryId: food.id }))
    const { api } = memoryApi(data)
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('button', { name: 'Delete Food' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete category?' })
    expect(dialog).toHaveAccessibleDescription(/Add another category first/)
    expect(
      within(dialog).queryByRole('button', { name: 'Move and delete' }),
    ).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('textbox', { name: 'Name of category Food' })).toBeInTheDocument()
  })
})

describe('Importing a bank statement (OFX)', () => {
  /** A statement read by the main process: only date, name, amount and direction. */
  function withStatement(data: AppData, entries: OfxEntry[]) {
    const mem = memoryApi(data)
    mem.api.openOfx = async () => ({
      status: 'ok',
      statement: { currency: 'BRL', entries, skipped: 1 },
    })
    return mem
  }

  it('previews the lines, then adds them as plain movements with no category', async () => {
    const user = userEvent.setup()
    const data = seeded()
    const current = data.periods[1]!
    // One line in the current period, one already in the wallet, one in a month with no period.
    const before = addDays(data.periods[0]!.start, -10)
    const entries: OfxEntry[] = [
      { date: current.start, name: 'Bakery', amount: '12.30', type: 'out' },
      { date: current.start, name: 'groceries', amount: '150.00', type: 'out' },
      { date: before, name: 'Refund', amount: '20', type: 'in' },
    ]
    const { api, state } = withStatement(data, entries)
    const { container } = renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Import OFX' }))
    const dialog = screen.getByRole('dialog', { name: 'Import bank statement' })
    expect(dialog).toHaveAccessibleDescription(
      expect.stringContaining(
        '2 new movements and 1 already in this wallet is left out. 1 line was ignored',
      ),
    )
    expect(dialog).toHaveAccessibleDescription(expect.stringContaining('A period is created'))
    const preview = within(dialog).getByRole('table', { name: 'Movements in the statement' })
    expect(within(preview).getAllByRole('row')).toHaveLength(4)
    expect(within(preview).getByText('Already in the wallet')).toBeInTheDocument()
    await expectNoAxeViolations(container)

    await user.click(within(dialog).getByRole('button', { name: 'Import 2 movements' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Imported 2 movements and created 1 period.')).toBeInTheDocument()
    await waitFor(() => expect(state.saved?.transactions).toHaveLength(6))
    const bakery = state.saved!.transactions.find((t) => t.name === 'Bakery')!
    expect(bakery).toMatchObject({
      amount: 1230,
      type: 'out',
      description: '',
      date: current.start,
    })
    expect(bakery).not.toHaveProperty('categoryId')
    expect(state.saved!.savedExpenses).toEqual([])
    expect(state.saved!.plans).toEqual([])
    expect(state.saved!.periods).toHaveLength(3)

    // The view moved to the newest imported movement's period: the current one.
    const table = screen.getByRole('table', { name: /Movements in this period/ })
    const row = within(table).getByText('Bakery').closest('tr')!
    expect(within(row).getByText('No category')).toBeInTheDocument()

    // Editing keeps "No category" until one is chosen.
    await user.click(within(row).getByRole('button', { name: /^Edit Bakery/ }))
    const form = screen.getByRole('dialog', { name: 'Edit movement' })
    const category = within(form).getByLabelText('Category')
    expect(category).toHaveDisplayValue('No category')
    await user.selectOptions(category, 'Food')
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(state.saved!.transactions.find((t) => t.name === 'Bakery')!.categoryId).toBe(
        data.categories[0]!.id,
      ),
    )
  })

  it('imports nothing twice and explains a file it cannot read', async () => {
    const user = userEvent.setup()
    const data = seeded()
    const { api } = withStatement(data, [
      { date: data.periods[1]!.start, name: 'Groceries', amount: '150', type: 'out' },
    ])
    renderApp(api)
    await user.click(await screen.findByRole('button', { name: 'Import OFX' }))
    let dialog = screen.getByRole('dialog', { name: 'Import bank statement' })
    expect(within(dialog).queryByRole('button', { name: /^Import \d/ })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))

    api.openOfx = async () => ({ status: 'invalid' })
    await user.click(screen.getByRole('button', { name: 'Import OFX' }))
    dialog = screen.getByRole('dialog', { name: 'Import bank statement' })
    expect(dialog).toHaveAccessibleDescription(/could not be read as an OFX bank statement/)
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))

    api.openOfx = async () => ({ status: 'cancelled' })
    await user.click(screen.getByRole('button', { name: 'Import OFX' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
