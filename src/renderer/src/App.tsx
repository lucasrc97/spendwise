import { useState } from 'react'
import { useStore } from './state/store'
import { useResolvedTheme } from './lib/useTheme'
import { ThemeContext } from './lib/themeContext'
import { newId } from './lib/id'
import { SettingsView } from './components/SettingsView'
import { WalletForm } from './components/WalletForm'
import { WalletView } from './components/WalletView'

type Route = { page: 'wallet'; id: string } | { page: 'settings' } | { page: 'home' }

export function App() {
  const {
    data,
    dispatch,
    loadStatus,
    saveStatus,
    retryLoad,
    saveNow,
    recoveredFile,
    dismissRecovered,
  } = useStore()
  const theme = useResolvedTheme(data.settings.theme)
  const [route, setRoute] = useState<Route>({ page: 'home' })
  const [addingWallet, setAddingWallet] = useState(false)

  if (loadStatus === 'loading') {
    return (
      <main className="empty-state center" aria-busy="true">
        <p>Loading your data…</p>
      </main>
    )
  }

  if (loadStatus === 'error') {
    return (
      <main className="empty-state center">
        <h1 tabIndex={-1}>Could not load your data</h1>
        <p>The data file could not be read. Nothing was changed.</p>
        <button type="button" className="btn btn-primary" onClick={retryLoad}>
          Try again
        </button>
      </main>
    )
  }

  // A deleted or unknown wallet falls back to the first one, so the welcome screen only
  // shows when there are no wallets at all.
  const wallet =
    route.page === 'settings'
      ? undefined
      : ((route.page === 'wallet' ? data.wallets.find((w) => w.id === route.id) : undefined) ??
        data.wallets[0])
  const activeWalletId = wallet?.id

  return (
    <ThemeContext.Provider value={theme}>
      <div className="app">
        <nav className="sidebar" aria-label="Main">
          <div className="brand">SpendWise</div>
          <div className="stack">
            <h2 className="tile-label">Wallets</h2>
            {data.wallets.length === 0 ? (
              <p className="small muted">No wallets yet.</p>
            ) : (
              <ul className="nav-list">
                {data.wallets.map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      className="nav-item"
                      aria-current={
                        route.page !== 'settings' && w.id === activeWalletId ? 'page' : undefined
                      }
                      onClick={() => setRoute({ page: 'wallet', id: w.id })}
                    >
                      {w.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="btn" onClick={() => setAddingWallet(true)}>
              Add wallet
            </button>
          </div>
          <div className="sidebar-footer">
            <button
              type="button"
              className="nav-item"
              aria-current={route.page === 'settings' ? 'page' : undefined}
              onClick={() => setRoute({ page: 'settings' })}
            >
              Settings
            </button>
            <p
              className={`save-status ${saveStatus === 'error' ? 'error' : ''}`}
              role="status"
              aria-live="polite"
            >
              {saveStatus === 'saving' && 'Saving…'}
              {saveStatus === 'saved' && 'All changes saved'}
              {saveStatus === 'error' && 'Could not save your changes.'}
            </p>
            {saveStatus === 'error' && (
              <button
                type="button"
                className="btn btn-small"
                onClick={() => saveNow().catch(() => undefined)}
              >
                Try saving again
              </button>
            )}
          </div>
        </nav>

        <main className="content">
          {recoveredFile && (
            <div className="content-inner banner-wrap">
              <div className="alert" role="alert">
                <p>
                  Your data file could not be read, so SpendWise started empty. The old file was
                  kept as <code>{recoveredFile}</code> in the app&apos;s data folder.
                </p>
                <button type="button" className="btn btn-small" onClick={dismissRecovered}>
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {route.page === 'settings' ? (
            <SettingsView />
          ) : wallet ? (
            <WalletView key={wallet.id} wallet={wallet} />
          ) : (
            <div className="content-inner">
              <section className="card empty-state center" aria-labelledby="welcome">
                <h1 id="welcome" tabIndex={-1}>
                  Welcome to SpendWise
                </h1>
                <p>
                  Create a wallet, add a period with its opening and closing dates, then record
                  income and expenses by category.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setAddingWallet(true)}
                >
                  Create your first wallet
                </button>
              </section>
            </div>
          )}
        </main>
      </div>

      {addingWallet && (
        <WalletForm
          title="New wallet"
          submitLabel="Add wallet"
          onSubmit={(name) => {
            const w = { id: newId(), name, createdAt: new Date().toISOString() }
            dispatch({ type: 'wallet/add', wallet: w })
            setRoute({ page: 'wallet', id: w.id })
          }}
          onClose={() => setAddingWallet(false)}
        />
      )}
    </ThemeContext.Provider>
  )
}
