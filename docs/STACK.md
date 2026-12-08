# STACK.md

## Project

SpendWise: a desktop app to track money in wallets, split into user-defined periods, with
movements (income/expense) by category and pie charts per period and across periods.

## Kickoff Decisions

- Preset: desktop app (Electron). Project size: small (`docs/STACK.md` and `docs/DESIGN.md`). UI languages: English (default, also on first run) and Brazilian Portuguese (added in 0.2.0), chosen in a select in Settings; no "System" option. Code, comments, docs: English.
- UI: light + dark following the system, manual override in Settings; WCAG 2.2 AA; design system in `docs/DESIGN.md`.
- Data: local JSON file in the Electron `userData` folder; export/import JSON backup. No server, no login.
- Currency: one app-wide ISO 4217 code chosen in Settings (default BRL); display only, no conversion.
- Tests: critical parts (calculations, parsing, validation, storage) plus flow and axe accessibility tests on the main screens; lint, format and type checks.
- CI: not set up (not asked).
- Build: Windows only, unsigned. NSIS installer + portable .exe need Windows (or Wine); from Linux without Wine, `dist:win:zip` builds a portable zip. Electron fuses harden the binary.
- README: English, short, essentials (default).
- Commits: allowed on branch `feat/initial-app`, several by topic, Conventional Commits in English, real dates. No push, tag or release.
- Saved movements (0.3.0): a "Save for next time" checkbox on the movement form, for income and expenses; typing a saved name in a new movement suggests it and fills in type, amount, category and description. Saved movements are global (not per wallet), matched by name with case ignored (saving the same name replaces it), and listed in Settings with a delete button. No suggestions while editing a movement.
- Installments and monthly charges (0.4.0): an "Installments" field (1 = single payment, up to 120) and a "Repeat every month" checkbox when adding a movement; they are not used together. Either creates a plan (`plans` in the data). The first occurrence is added at once on the chosen date; occurrence k is due the same day k months later (clamped to short months). Installments split the total in whole cents with the remainder in the first and are named "Name (k/n)".
- Pending (0.4.0): a "Pending (N)" tab in the period lists occurrences due up to the period's end that are not added yet, overdue ones included (marked, and only "Add on the first day", since movement dates must fall inside the period). Each can be added on the period's first day or on its due date. Occurrences are tracked by the movements that carry `planId` and `occurrence`, so deleting such a movement makes it pending again. Dates are a starting point: an added installment can be edited freely (pay early).
- Charges (0.4.0): the Pending tab also lists active plans with "Stop" (cancels the plan: nothing more becomes pending; added movements stay) and, for installments, "Pay off" (adds every remaining installment on one date inside the period). Saved movements keep the installment count but not "Repeat every month" (not chosen at kickoff); there is no "skip this month".
- Editing saved movements (0.4.0): an Edit button in Settings. Only the name is required; amount, category, description and installments can be empty, and an empty field leaves that field of the movement form as it is when the saved movement is used.
- Category names (0.3.0): only the starter categories the user has not renamed follow the UI language; renamed and user-created categories keep their names.
- Category descriptions (0.5.0): optional text (up to 500 characters) edited in Settings in its own dialog with a text box ("Edit"); saving it empty removes it. It shows as a round "?" button beside the category in the Settings table and beside the Category field of the movement form; hover, focus or a click opens it in a floating bubble that pushes nothing, and Escape closes it.
- Category colors (0.5.0): the 8 palette colors stay (they adapt to the theme) plus "Custom…", which shows the system color picker and a hex field (`#abc`, `abc` or `#aabbcc`). A custom color is the same in both themes.
- Categories in use (0.5.0): renaming and recoloring always worked (movements point to the category id). Deleting a category in use now asks for another category that receives its movements, saved movements and charges ("Move and delete"), which also merges two categories. With no other category, it cannot be deleted.
- Bank statement import (0.6.0): an "Import OFX" button in the wallet reads an OFX file (1.x SGML or 2.x XML; `.ofx` or `.qfx`) and adds each line as a plain movement with only its name (MEMO, or NAME when there is no MEMO), date (the date part of DTPOSTED, as the bank wrote it) and amount (the sign gives income or expense). No category, no description, no saved movement, no repeat, no installments: the user fills them in later. A preview dialog shows everything first. Chosen over CSV because OFX is one standard for every bank, with signed amounts; CSV columns differ per bank.
- Movements without a category (0.6.0): `Transaction.categoryId` is optional. They show as "No category" in gray (`NO_CATEGORY_COLOR`), group under `NO_CATEGORY` in charts, and the edit form offers "No category" only for a movement that has none. New movements, plans and the form's default still always have a category.
- Import periods (0.6.0): a line whose date no period of the wallet covers gets a period created for its calendar month, cut short where an existing period starts or ends inside that month, so periods never overlap.
- Import duplicates (0.6.0): a line equal to a movement already in the wallet (date, direction, amount and name, case ignored) is left out, counted as a multiset so two equal purchases on one day both come in. Renaming an imported movement makes the same line count as new on a second import. The bank's transaction id (FITID) is not used: the IOF line shares its purchase's id.
- Privacy of statements: the main process parses the file and returns only date, name, amount and direction; account numbers (ACCTID), transaction ids and every other field never reach the renderer or the data file. Tests use a made-up OFX; never commit a real statement.
- Git identity: the repository needs the GitHub noreply email in its local config before committing (not provided at kickoff).

## Stack

- Electron with electron-vite and electron-builder: a Windows desktop app with local files and no server.
- React + TypeScript (strict), Recharts for charts. Plain CSS with tokens (`src/renderer/src/styles/tokens.css`) instead of a component library, so `docs/DESIGN.md` stays the only design source.
- Vitest + Testing Library + jsdom + axe-core for logic, flow and accessibility tests. ESLint (typescript-eslint, react-hooks, jsx-a11y), Stylelint (strict tokens), Prettier.

## Sources

- Versions, dependencies and scripts: `package.json`. Packaging: `electron-builder.yml`.

## Commands

- Scripts in `package.json`: `dev`, `test`, `lint`, `format:check`, `typecheck`.
- Windows build: `npm run dist:win` (NSIS installer and portable .exe, output in `release/`) needs Windows or Wine; from Linux without Wine use `npm run dist:win:zip`.

## Conventions

- `src/main`: Electron main process and file storage. `src/preload`: the `window.spendwise` bridge. `src/shared`: types and data validation used by both sides. `src/renderer/src`: React app (`lib` = pure logic, `state` = reducer + store, `components` = UI).
- Amounts are integer cents. Dates are `YYYY-MM-DD` strings without time zone.
- Movements belong to a wallet and are matched to periods by date; periods in one wallet cannot overlap. The movement form only accepts a date inside the period it was opened from (for installments, the first one), so a new or edited movement never vanishes from the table.
- Categories are global (shared by all wallets) and store a palette slot (0-7). A user-picked color is `customColor` (`#rrggbb`, lowercase, used in both themes); draw a category with `categoryColor`, never with the slot alone. `description` is optional and left out when empty.
- Starter categories carry a `key` (`src/shared/categories.ts`); the reducer renames them to the current language on load, import and language change (`localizeCategories`), and drops the key when the user renames one. Files from before 0.3.0 get keys from names that match a starter name in any language.
- Saved movements live in `savedExpenses` (optional in files before 0.3.0); their `categoryId`, `amount` and `installments` are optional and left out when not set. A category in use is deleted only with `moveTo` (`category/delete`), which moves its movements, saved movements and plans first.
- Everything the app stores goes through `parseAppData` on save, load, export and import, and it rebuilds each record field by field: a field missing there is dropped silently. `tests/backup.test.ts` uses fixtures that satisfy `Required<...>` of every type, so a new field fails the type check until it is added there, and the round trips fail until `parseAppData` keeps it.
- All saved or imported data passes `parseAppData` (in the main process too) before use: shape, unique ids, existing references, no overlapping periods.
- UI text lives in `src/renderer/src/i18n` (`en.ts` defines the keys; every language implements `Messages`). Components read it with `useI18n()`; never hardcode user-facing text. Native dialogs in the main process use `src/main/messages.ts`.
- Numbers, dates and the native date picker share one locale: `en` = en-US, `pt-BR` = pt-BR. The main process reads the language before startup and passes it as Chromium's `--lang`, so a language change needs a restart: choosing another language opens a "Restart required" dialog; OK saves and restarts, Cancel keeps the current language.
- Stable layout: messages, notices and optional fields never push the screen (rules in `docs/DESIGN.md`, "Stable layout"). `Field` always keeps its message line unless `noMessage` is set; inline buttons go in its `trailing` slot. The wallet's movements and chart are tabs (`Tabs`, ARIA tabs pattern).
- Layout: only `.sidebar` and `.content` scroll (the page never does); both are `position: relative` so screen-reader-only text stays inside them.
- Amounts allow only the decimals the currency has.

## Do Not Use

- `nodeIntegration`, disabling `contextIsolation` or `sandbox`: use the preload bridge.
- Raw colors, radii or fonts in CSS outside `tokens.css` (Stylelint enforces it).
- Floating-point amounts: use cents.

## References

Design system: `docs/DESIGN.md`.
