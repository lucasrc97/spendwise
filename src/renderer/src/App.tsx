import { useState } from 'react'
import { useStore } from './state/store'
import { useResolvedTheme } from './lib/useTheme'
import { ThemeContext } from './lib/themeContext'
import { newId } from './lib/id'
import { SettingsView } from './components/SettingsView'
import { WalletForm } from './components/WalletForm'
import { WalletView } from './components/WalletView'
import { I18nProvider, useI18n } from './i18n'

type Route = { page: 'wallet'; id: string } | { page: 'settings' } | { page: 'home' }

export function App() {
  const { data, api } = useStore()
  return (
    <I18nProvider pref={data.settings.language} launch={api.launch}>
      <AppContent />
    </I18nProvider>
  )
}

function AppContent() {
  const { t } = useI18n()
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
        <p>{t.app.loading}</p>
      </main>
    )
  }

  if (loadStatus === 'error') {
    return (
      <main className="empty-state center">
        <h1 tabIndex={-1}>{t.app.loadErrorTitle}</h1>
        <p>{t.app.loadErrorText}</p>
        <button type="button" className="btn btn-primary" onClick={retryLoad}>
          {t.app.tryAgain}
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
        <nav className="sidebar" aria-label={t.app.mainNav}>
          <div className="brand">SpendWise</div>
          <div className="stack">
            <h2 className="tile-label">{t.app.wallets}</h2>
            {data.wallets.length === 0 ? (
              <p className="small muted">{t.app.noWallets}</p>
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
              {t.app.addWallet}
            </button>
          </div>
          <div className="sidebar-footer">
            <button
              type="button"
              className="nav-item"
              aria-current={route.page === 'settings' ? 'page' : undefined}
              onClick={() => setRoute({ page: 'settings' })}
            >
              {t.app.settings}
            </button>
            <p
              className={`save-status ${saveStatus === 'error' ? 'error' : ''}`}
              role="status"
              aria-live="polite"
            >
              {saveStatus === 'saving' && t.app.saving}
              {saveStatus === 'saved' && t.app.saved}
              {saveStatus === 'error' && t.app.saveError}
            </p>
            {saveStatus === 'error' && (
              <button
                type="button"
                className="btn btn-small"
                onClick={() => saveNow().catch(() => undefined)}
              >
                {t.app.retrySave}
              </button>
            )}
          </div>
        </nav>

        <main className="content">
          {recoveredFile && (
            <div className="content-inner banner-wrap">
              <div className="alert" role="alert">
                <p>
                  {t.app.recoveredBefore}
                  <code>{recoveredFile}</code>
                  {t.app.recoveredAfter}
                </p>
                <button type="button" className="btn btn-small" onClick={dismissRecovered}>
                  {t.app.dismiss}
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
                  {t.app.welcomeTitle}
                </h1>
                <p>{t.app.welcomeText}</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setAddingWallet(true)}
                >
                  {t.app.createFirstWallet}
                </button>
              </section>
            </div>
          )}
        </main>
      </div>

      {addingWallet && (
        <WalletForm
          title={t.app.newWallet}
          submitLabel={t.app.addWallet}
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
