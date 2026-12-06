# STACK.md

## Project

SpendWise: a desktop app to track money in wallets, split into user-defined periods, with
movements (income/expense) by category and pie charts per period and across periods.

## Kickoff Decisions

- Preset: desktop app (Electron). UI languages: English and Brazilian Portuguese (added after 0.1.0), chosen in Settings or following the system. Code, comments, docs: English.
- UI: light + dark following the system, manual override in Settings; WCAG 2.2 AA; design system in `DESIGN.md`.
- Data: local JSON file in the Electron `userData` folder; export/import JSON backup. No server, no login.
- Currency: one app-wide ISO 4217 code chosen in Settings (default BRL); display only, no conversion.
- Tests: critical parts (calculations, parsing, validation, storage) plus flow and axe accessibility tests on the main screens; lint, format and type checks.
- CI: not set up (not asked).
- Build: Windows only, unsigned. NSIS installer + portable .exe need Windows (or Wine); from Linux without Wine, `dist:win:zip` builds a portable zip. Electron fuses harden the binary.
- README: English, short, essentials (default).
- Commits: allowed on branch `feat/initial-app`, several by topic, Conventional Commits in English, real dates. No push, tag or release.
- Git identity: the repository needs the GitHub noreply email in its local config before committing (not provided at kickoff).

## Stack

- Electron 45, electron-vite 6 (Vite 8), electron-builder 26.
- React 19 + TypeScript 5 (strict), Recharts 3 for charts. Plain CSS with tokens (`src/renderer/src/styles/tokens.css`).
- Vitest 5 + Testing Library + jsdom + axe-core. ESLint 9 (typescript-eslint, react-hooks, jsx-a11y), Stylelint (strict tokens), Prettier.

## Commands

| Task          | Command                                          |
| ------------- | ------------------------------------------------ |
| Install       | `npm install`                                    |
| Dev           | `npm run dev`                                    |
| Test          | `npm test`                                       |
| Lint          | `npm run lint`                                   |
| Format        | `npm run format` (check: `npm run format:check`) |
| Type check    | `npm run typecheck`                              |
| Build Windows | `npm run dist:win` (output in `release/`)        |

## Conventions

- `src/main`: Electron main process and file storage. `src/preload`: the `window.spendwise` bridge. `src/shared`: types and data validation used by both sides. `src/renderer/src`: React app (`lib` = pure logic, `state` = reducer + store, `components` = UI).
- Amounts are integer cents. Dates are `YYYY-MM-DD` strings without time zone.
- Movements belong to a wallet and are matched to periods by date; periods in one wallet cannot overlap.
- Categories are global (shared by all wallets) and store a palette slot (0-7), not a hex color.
- All saved or imported data passes `parseAppData` (in the main process too) before use: shape, unique ids, existing references, no overlapping periods.
- UI text lives in `src/renderer/src/i18n` (`en.ts` defines the keys; every language implements `Messages`). Components read it with `useI18n()`; never hardcode user-facing text. Native dialogs in the main process use `src/main/messages.ts`.
- Numbers, dates and the native date picker share one locale: the chosen language (`en` = en-US, `pt-BR`), or with "System" the locale Chromium started with. The main process reads the language before startup and passes it as Chromium's `--lang`, so the picker changes format only after a restart (Settings offers "Restart now").
- Amounts allow only the decimals the currency has.

## Do Not Use

- `nodeIntegration`, disabling `contextIsolation` or `sandbox`: use the preload bridge.
- Raw colors, radii or fonts in CSS outside `tokens.css` (Stylelint enforces it).
- Floating-point amounts: use cents.

## References

Design system: `DESIGN.md`.
