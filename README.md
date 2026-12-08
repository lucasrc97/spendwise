# SpendWise

A desktop app to track money in wallets, split into periods you define, with income and expenses by category and charts per period and across periods.

## Features

- Wallets to keep separate pots of money apart.
- Periods with an opening and closing date you choose (for example one month); periods in a wallet cannot overlap.
- Movements with name, description, category, income or expense, amount and date.
- Installments and monthly charges: split a total into installments or tick "Repeat every month"; the first is added now and each later one shows in the period's **Pending** tab, to add on the first day or on its due date.
- Stop a charge at any time, or pay off the remaining installments on one date.
- Saved movements: tick "Save for next time", and typing that name later fills in the rest; edit them in Settings, leaving any field but the name empty.
- Custom categories shared by all wallets, each with one of 8 colors or any custom color (picker or hex code) and an optional description shown as help; the starter categories follow the app's language.
- Delete a category in use by moving its movements to another category.
- Import a bank statement (OFX): each line comes in with its name, date and amount, after a preview that leaves out movements already in the wallet; category and description are filled in later.
- Configurable currency by ISO 4217 code (for example BRL, R$); display only, no conversion.
- Period totals: income, expenses, period result and the balance on the closing date.
- Pie chart of a period by category, with a table of amounts.
- Comparison of periods side by side, with a pie per period and a table by category.
- English (default) and Brazilian Portuguese, chosen in Settings; dates, numbers and the calendar follow the chosen language.
- Light and dark theme, following the system or set manually.
- JSON export and import of all data.
- Data stored locally in a JSON file in the app's user-data folder; no account, no server.

## Requirements

- Windows 10 or 11 (x64) to run the build.
- Node.js 22 and npm to build from source.

## Install

1. Download the Windows zip from the release page.
2. Extract it to any folder.
3. Run `SpendWise.exe`.

The app is not code-signed, so Windows SmartScreen may warn on first launch. Click **More info**, then **Run anyway**.

## Build from source

```bash
npm install
npm run dev            # run in development
npm test               # tests
npm run dist:win       # Windows NSIS installer and portable .exe (run on Windows)
npm run dist:win:zip   # Windows x64 zip (also works on Linux without Wine)
```

The build output goes to `release/`.

## Usage

1. Create a wallet.
2. Add a period with its opening and closing dates.
3. In **Settings**, choose the currency and add your categories.
4. Add movements to the wallet; each one counts in the period that contains its date.
5. Open a period to see its totals, closing balance and pie chart, or pick **Compare periods** to compare two or more.
6. Use **Settings > Backup** to export or import your data as JSON.
