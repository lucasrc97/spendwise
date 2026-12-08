import type { CategoryKey, FlowType } from '@shared/types'

const flowName = (flow: FlowType) => (flow === 'out' ? 'Expenses' : 'Income')

/** Names of the starter categories, shown in the current language until renamed. */
const categoryNames: Record<CategoryKey, string> = {
  food: 'Food',
  bills: 'Bills',
  expenses: 'Expenses',
  transport: 'Transport',
  leisure: 'Leisure',
  salary: 'Salary',
  other: 'Other',
}

/** English UI text. Every other language must provide the same keys (see Messages). */
export const en = {
  common: {
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    edit: 'Edit',
    name: 'Name',
    total: 'Total',
    actions: 'Actions',
    category: 'Category',
    amount: 'Amount',
    enterName: 'Enter a name.',
    unknownCategory: 'Unknown category',
    income: 'Income',
    expenses: 'Expenses',
  },
  categoryNames,
  colorNames: ['Blue', 'Orange', 'Aqua', 'Yellow', 'Magenta', 'Green', 'Violet', 'Red'],

  app: {
    loading: 'Loading your data…',
    loadErrorTitle: 'Could not load your data',
    loadErrorText: 'The data file could not be read. Nothing was changed.',
    tryAgain: 'Try again',
    mainNav: 'Main',
    wallets: 'Wallets',
    noWallets: 'No wallets yet.',
    addWallet: 'Add wallet',
    newWallet: 'New wallet',
    settings: 'Settings',
    saving: 'Saving…',
    saved: 'All changes saved',
    saveError: 'Could not save your changes.',
    retrySave: 'Try saving again',
    recoveredBefore:
      'Your data file could not be read, so SpendWise started empty. The old file was kept as ',
    recoveredAfter: " in the app's data folder.",
    dismiss: 'Dismiss',
    welcomeTitle: 'Welcome to SpendWise',
    welcomeText:
      'Create a wallet, add a period with its opening and closing dates, then record income and expenses by category.',
    createFirstWallet: 'Create your first wallet',
  },

  walletForm: {
    enterName: 'Enter a name for the wallet.',
  },

  wallet: {
    rename: 'Rename',
    renameTitle: 'Rename wallet',
    deleteWallet: 'Delete wallet',
    deleteWalletTitle: 'Delete wallet?',
    deleteWalletMessage: (name: string) =>
      `"${name}" and all its periods and movements will be deleted. This cannot be undone.`,
    noPeriodsTitle: 'No periods yet',
    noPeriodsText:
      'A period has an opening and a closing date, for example one month. Movements dated inside it are added up until it closes.',
    addPeriod: 'Add period',
    view: 'View',
    viewPeriod: 'Period',
    viewCompare: 'Compare periods',
    chartShows: 'Chart shows',
    period: 'Period',
    editPeriod: 'Edit period',
    deletePeriod: 'Delete period',
    newPeriod: 'New period',
    opensCloses: (start: string, end: string) => `Opens ${start} · closes ${end}`,
    currentPeriod: ' · current period',
    orphans: (n: number) =>
      n === 1
        ? '1 movement in this wallet is dated outside every period.'
        : `${n} movements in this wallet are dated outside every period.`,
    periodTotals: 'Period totals',
    periodResult: 'Period result',
    balanceOn: (date: string) => `Balance on ${date}`,
    balanceHint: 'All movements up to the closing date',
    byCategory: (flow: FlowType) => `${flowName(flow)} by category`,
    byCategoryOf: (flow: FlowType, period: string) => `${flowName(flow)} by category, ${period}`,
    noneInPeriod: (flow: FlowType) => `No ${flowName(flow).toLowerCase()} in this period yet.`,
    movements: 'Movements',
    chartTab: 'Chart',
    periodDetails: 'Period details',
    addMovement: 'Add movement',
    added: (name: string) => `Added "${name}".`,
    addedInstallments: (name: string, n: number) => `Added "${name}" in ${n} installments.`,
    updated: (name: string) => `Updated "${name}".`,
    deleted: (name: string) => `Deleted "${name}".`,
    deletePeriodTitle: 'Delete period?',
    deletePeriodMessage: (name: string) =>
      `"${name}" will be deleted. Its movements stay in the wallet and will appear again in any period that covers their dates.`,
    deleteTxTitle: 'Delete movement?',
    deleteTxMessage: (name: string, amount: string) => `"${name}" (${amount}) will be deleted.`,
    deleteTx: 'Delete movement',
  },

  periodForm: {
    newTitle: 'New period',
    editTitle: 'Edit period',
    opening: 'Opening date',
    closing: 'Closing date',
    nameOptional: 'Name (optional)',
    nameHint: (label: string) => `Leave empty to use "${label}".`,
    enterOpening: 'Enter the opening date.',
    enterClosing: 'Enter the closing date.',
    closingBeforeOpening: 'The closing date must be on or after the opening date.',
    overlap: (name: string, range: string) =>
      `These dates overlap "${name}" (${range}). Periods in a wallet cannot overlap.`,
    add: 'Add period',
  },

  txForm: {
    addTitle: 'Add movement',
    editTitle: 'Edit movement',
    type: 'Type',
    expenseOut: 'Expense (out)',
    incomeIn: 'Income (in)',
    amountLabel: (symbol: string) => `Amount (${symbol})`,
    amountHint: 'Use . or , for decimals',
    wholeAmount: (example: string) =>
      `Enter a whole amount greater than zero, for example ${example}.`,
    amountError: (example: string) => `Enter an amount greater than zero, for example ${example}.`,
    date: 'Date',
    enterDate: 'Enter a date.',
    dateInPeriod: (range: string) => `Choose a date in this period: ${range}.`,
    newCategoryOption: '+ New category…',
    newCategoryName: 'New category name',
    enterNewCategory: 'Enter a name for the new category.',
    chooseCategory: 'Choose a category.',
    descriptionOptional: 'Description (optional)',
    add: 'Add movement',
    saveForLater: 'Save for next time',
    saveForLaterHint:
      'Typing this name in a new movement fills in the type, amount, installments, category and description.',
    replacesSaved: (name: string) => `Replaces the saved "${name}".`,
    suggestions: 'Saved movements',
    suggestionCount: (n: number) =>
      n === 1
        ? '1 saved movement matches. Use the arrow keys to choose it.'
        : `${n} saved movements match. Use the arrow keys to choose one.`,
    filledFrom: (name: string) => `Filled in from the saved "${name}".`,
    totalLabel: (symbol: string) => `Total amount (${symbol})`,
    installments: 'Installments',
    installmentsHint: 'Use 1 for a single payment.',
    installmentsError: (max: number) => `Enter a whole number from 1 to ${max}.`,
    installmentsTooSmall: (n: number) => `The amount is too small for ${n} installments.`,
    installmentsSplit: (count: number, first: string, rest: string) =>
      first === rest ? `${count} × ${rest}` : `1 × ${first} + ${count - 1} × ${rest}`,
    installmentsDates:
      'With 2 or more installments, one movement is added per month from the chosen date. Each one can be edited later, for example to pay early.',
    inInstallments: (n: number) => `in ${n} installments`,
  },

  txTable: {
    empty: 'No movements in this period yet.',
    caption: 'Movements in this period, newest first',
    date: 'Date',
    type: 'Type',
    income: 'Income',
    expense: 'Expense',
    editLabel: (name: string, date: string) => `Edit ${name}, ${date}`,
    deleteLabel: (name: string, date: string) => `Delete ${name}, ${date}`,
  },

  chart: {
    share: 'Share',
  },

  compare: {
    pick: 'Periods to compare',
    pickMore: 'Choose at least two periods to compare.',
    pies: (flow: FlowType) => `${flowName(flow)} by category, share of each period`,
    none: (flow: FlowType) => `No ${flowName(flow).toLowerCase()}`,
    total: (amount: string) => `Total ${amount}`,
    table: (flow: FlowType) => `${flowName(flow)} by category and period`,
    noneInPeriods: (flow: FlowType) => `No ${flowName(flow).toLowerCase()} in these periods.`,
    change: 'Change vs previous',
    note: 'Pies show each category’s share of its own period; the table shows the amounts. “Change vs previous” compares the last two selected periods.',
  },

  settings: {
    title: 'Settings',
    language: 'Language',
    restartTitle: 'Restart required',
    restartMessage: 'SpendWise needs to restart to change the language.',
    ok: 'OK',
    restartError: 'Could not restart. Close and open SpendWise again.',
    restartSaveError: 'Could not save the language, so SpendWise did not restart. Try again.',
    restarting: 'Restarting…',
    appearance: 'Appearance',
    theme: 'Theme',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    backup: 'Backup',
    backupText:
      "Export saves all wallets, periods, movements and settings to a JSON file. Import replaces everything with the file's contents.",
    exportData: 'Export data',
    importData: 'Import data',
    exported: 'Data exported.',
    exportCancelled: 'Export cancelled.',
    exportError: 'Could not export the data.',
    nothingImported: 'Nothing imported: the file was not chosen or is not a SpendWise backup.',
    readError: 'Could not read the file.',
    imported: 'Data imported.',
    replaceTitle: 'Replace all data?',
    replaceMessage: (wallets: number, movements: number) =>
      `The backup has ${wallets} ${wallets === 1 ? 'wallet' : 'wallets'} and ${movements} ${movements === 1 ? 'movement' : 'movements'}. Everything currently in SpendWise will be replaced.`,
    replaceConfirm: 'Replace data',
    currency: 'Currency',
    example: (amount: string) => `Example: ${amount}`,
    otherCode: 'Other code…',
    isoCode: 'ISO currency code',
    isoError: 'Enter a three-letter ISO 4217 code, for example BRL, USD or EUR.',
    apply: 'Apply',
    currencyNote:
      'Changing the currency changes only how amounts are shown; it does not convert them.',
    categories: 'Categories',
    newCategory: 'New category',
    categoryExists: 'A category with this name already exists.',
    addCategory: 'Add category',
    categoryAdded: (name: string) => `Added "${name}".`,
    noCategories: 'No categories yet. Add one above.',
    color: 'Color',
    colorFor: (name: string) => `Color for ${name}`,
    usedTitle: 'Used by movements or saved movements; change them first',
    deleteUnavailable: (name: string) =>
      `Delete ${name} (unavailable: used by movements or saved movements)`,
    deleteNamed: (name: string) => `Delete ${name}`,
    categoryNote: 'A category used by movements or saved movements cannot be deleted.',
    deleteCategoryTitle: 'Delete category?',
    deleteCategoryMessage: (name: string) => `"${name}" will be deleted.`,
    deleteCategory: 'Delete category',
    categoryDeleted: (name: string) => `Deleted "${name}".`,
    nameUsed: 'Name already used.',
    categoryNameOf: (name: string) => `Name of category ${name}`,
    saved: 'Saved movements',
    savedText:
      'Typing a saved name in a new movement fills in the rest. To save one, tick "Save for next time" when adding or editing a movement. Only the name is required: empty fields are left for you to fill in.',
    savedEmpty: 'No saved movements yet.',
    savedCaption: 'Saved movements, by name',
    deleteSavedNamed: (name: string) => `Delete saved ${name}`,
    deleteSavedTitle: 'Delete saved movement?',
    deleteSavedMessage: (name: string) =>
      `"${name}" will no longer be suggested. Movements already added stay as they are.`,
    deleteSaved: 'Delete saved movement',
    savedDeleted: (name: string) => `Deleted the saved "${name}".`,
    notSet: 'Not set',
    editSavedNamed: (name: string) => `Edit saved ${name}`,
    editSavedTitle: 'Edit saved movement',
    savedUpdated: (name: string) => `Updated the saved "${name}".`,
    savedNameUsed: 'A saved movement with this name already exists.',
    amountOptional: (symbol: string) => `Total amount (${symbol}, optional)`,
    categoryOptional: 'Category (optional)',
    noCategory: 'None',
    installmentsOptional: 'Installments (optional)',
    installmentsSavedHint: 'Leave empty or 1 for a single payment.',
  },
}

/** The shape every language follows: same keys, same function signatures. */
export type Messages = typeof en
