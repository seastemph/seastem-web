import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useBlocker, useMatch } from 'react-router'
import PackageSection from '../ServicesPage/PackageSection.jsx'
import PasswordSignIn from './PasswordSignIn.jsx'
import ChangePassword from './ChangePassword.jsx'
import PackageFields from './PackageFields.jsx'
import MarketingFields from './MarketingFields.jsx'
import { PortfolioAdmin } from './PortfolioAdmin.jsx'
import { websiteServices } from '../../features/packages/definitions.js'
import { marketingGroups, billingModes } from '../../features/marketing/definitions.js'
import { prepareWebsiteDraft, prepareMarketingDraft, publicationStatus } from './adminCatalog.js'
import styles from './AdminPage.module.css'

const adminEndpoints = { website: '/api/admin/packages', marketing: '/api/admin/marketing-packages' }
const packageNames = Object.fromEntries(websiteServices.map(item => [item.id, item.name]))

const emptyCatalogs = () => ({ website: { records: [], status: 'idle', error: '' }, marketing: { records: [], status: 'idle', error: '' } })
const loadingCatalogs = previous => Object.fromEntries(Object.entries(previous).map(([key, value]) => [key, { ...value, status: 'loading', error: '' }]))
const initialSelections = { website: 'landing-page', monthly: 'monthly-social-media', 'one-time': 'one-time-social-media' }

async function requestCatalog({ url, method = 'GET', body, signal } = {}) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch(url, {
    method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'same-origin',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) {
    const error = new Error(result?.error || 'The package editor could not reach the server. Please try again.')
    error.status = response.status
    error.code = result?.code
    throw error
  }
  return result
}

function readUser(result) {
  if (typeof result?.user?.email !== 'string' || typeof result.user.mustChangePassword !== 'boolean') {
    throw new Error('The server did not confirm your sign-in. Please try again.')
  }
  return result.user
}

function keepValidSelections(previous, category, records) {
  const slots = category === 'website' ? ['website'] : ['monthly', 'one-time']
  const next = { ...previous }
  for (const slot of slots) {
    const choices = category === 'website' ? records : records.filter(item => item.draft.billing === slot)
    if (choices.length && !choices.some(item => item.id === previous[slot])) next[slot] = choices[0].id
  }
  return next
}

export default function AdminPage() {
  const portfolio = Boolean(useMatch('/admin/portfolio'))
  return <AdminWorkspace key={portfolio ? 'portfolio' : 'packages'} portfolio={portfolio} />
}

function AdminWorkspace({ portfolio }) {
  const [portfolioDirty, setPortfolioDirty] = useState(false)
  const warning = useRef(null)
  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionFailed, setSessionFailed] = useState(false)
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [category, setCategory] = useState('website')
  const [billing, setBilling] = useState('monthly')
  const [catalogs, setCatalogs] = useState(emptyCatalogs)
  const [selections, setSelections] = useState(initialSelections)
  const [planSelections, setPlanSelections] = useState({})
  const [edits, setEdits] = useState({})
  const [conflicts, setConflicts] = useState({})
  const [preview, setPreview] = useState(false)
  const [pending, setPending] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  const catalog = catalogs[category]
  const records = catalog.records
  const marketing = category === 'marketing'
  const selected = selections[marketing ? billing : 'website']
  const editKey = category + ':' + selected
  const record = records.find(item => item.id === selected)
  const edit = edits[editKey]
  const draft = edit?.draft || record?.draft
  const planId = planSelections[editKey] ?? draft?.plans?.[0]?.id
  const stale = Boolean(conflicts[editKey] || (edit && record && edit.revision !== record.revision))
  const hasEdits = portfolioDirty || Object.keys(edits).length > 0
  const canEdit = Boolean(user && !user.mustChangePassword && !showPassword)
  const navigation = useBlocker(hasEdits)
  const prepareDraft = marketing ? prepareMarketingDraft : prepareWebsiteDraft
  const availableRecords = marketing ? records.filter(item => item.draft.billing === billing) : records

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    requestCatalog({ url: '/api/admin/auth/session', signal: controller.signal }).then(result => {
      if (active) {
        const restored = readUser(result)
        setCatalogs(loadingCatalogs)
        setUser(restored)
      }
    }).catch(failure => {
      if (!active) return
      if (failure.status === 401) setUser(null)
      else {
        setSessionFailed(true)
        setError(failure.message || 'Your session could not be checked. Please try again.')
      }
    }).finally(() => { if (active) setCheckingSession(false) })
    return () => { active = false; controller.abort() }
  }, [sessionAttempt])

  useEffect(() => {
    if (portfolio || !user || user.mustChangePassword) return
    let active = true
    const controller = new AbortController()
    for (const [key, url] of Object.entries(adminEndpoints)) {
      requestCatalog({ url, signal: controller.signal }).then(result => {
        if (!Array.isArray(result.packages)) throw new Error('The package catalog could not be loaded.')
        if (!active) return
        setCatalogs(previous => ({ ...previous, [key]: { records: result.packages, status: 'loaded', error: '' } }))
        setSelections(previous => keepValidSelections(previous, key, result.packages))
      }).catch(failure => {
        if (!active) return
        if (failure.code === 'password_change_required') setUser(previous => previous && ({ ...previous, mustChangePassword: true }))
        else if (failure.status === 401 || failure.status === 403) setUser(null)
        setCatalogs(previous => ({ ...previous, [key]: { ...previous[key], status: 'error', error: failure.message || 'The packages could not be loaded. Please try again.' } }))
      })
    }
    return () => { active = false; controller.abort() }
  }, [user, portfolio])

  const onAuthError = useCallback(failure => {
    if (failure.code === 'password_change_required') setUser(previous => previous && ({ ...previous, mustChangePassword: true }))
    else setUser(null)
    setError(failure.message || 'Sign in again to continue.')
  }, [])

  useEffect(() => {
    if (navigation.state === 'blocked') warning.current?.showModal()
  }, [navigation.state])

  useEffect(() => {
    if (!hasEdits) return
    function beforeUnload(event) { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [hasEdits])

  function clearMessages() { setNotice(''); setError('') }
  function discardEdit(id) {
    setEdits(previous => {
      const next = { ...previous }
      delete next[id]
      return next
    })
    setConflicts(previous => ({ ...previous, [id]: false }))
  }
  function trackDraft(next) {
    clearMessages()
    if (JSON.stringify(next) === JSON.stringify(record.draft) && !stale) {
      discardEdit(editKey)
      return
    }
    setEdits(previous => ({
      ...previous,
      [editKey]: { revision: previous[editKey]?.revision ?? record.revision, draft: next },
    }))
  }
  function handleFailure(failure) {
    if (failure.code === 'password_change_required') setUser(previous => previous && ({ ...previous, mustChangePassword: true }))
    else if (failure.status === 401 || failure.status === 403) setUser(null)
    if (failure.status === 409) {
      setConflicts(previous => ({ ...previous, [editKey]: true }))
    } else {
      setError(failure.message || 'The request failed. Please try again.')
    }
  }

  async function load(reload = false) {
    if (inFlight.current || !user || user.mustChangePassword) return
    inFlight.current = true
    setPending(reload ? 'reload' : 'load')
    clearMessages()
    try {
      const result = await requestCatalog({ url: adminEndpoints[category] })
      if (!Array.isArray(result.packages)) throw new Error('The package catalog could not be loaded.')
      setCatalogs(previous => ({ ...previous, [category]: { records: result.packages, status: 'loaded', error: '' } }))
      setSelections(previous => keepValidSelections(previous, category, result.packages))
      if (reload) { discardEdit(editKey); setNotice('Latest draft loaded.') }
    } catch (failure) {
      if (failure.status === 401 || failure.status === 403 || failure.status === 409) handleFailure(failure)
      setCatalogs(previous => ({ ...previous, [category]: { ...previous[category], status: 'error', error: failure.message } }))
    } finally {
      inFlight.current = false
      setPending('')
    }
  }

  async function signIn(values) {
    if (inFlight.current) return
    inFlight.current = true
    setPending('login')
    clearMessages()
    try {
      const result = await requestCatalog({ url: '/api/admin/auth/login', method: 'POST', body: values })
      const signedIn = readUser(result)
      setShowPassword(false)
      setCatalogs(loadingCatalogs)
      setUser(signedIn)
    } catch (failure) {
      setError(failure.message || 'Sign-in failed. Please try again.')
    } finally {
      inFlight.current = false
      setPending(previous => previous === 'login' ? '' : previous)
    }
  }

  async function changePassword(values) {
    if (inFlight.current) return
    inFlight.current = true
    setPending('password')
    clearMessages()
    try {
      const result = await requestCatalog({ url: '/api/admin/auth/password', method: 'POST', body: values })
      setCatalogs(loadingCatalogs)
      setUser(readUser(result))
      setShowPassword(false)
      setNotice('Password updated.')
    } catch (failure) {
      handleFailure(failure)
    } finally {
      inFlight.current = false
      setPending(previous => previous === 'password' ? '' : previous)
    }
  }

  async function commit(publish) {
    if (inFlight.current || !user || user.mustChangePassword || stale) return
    inFlight.current = true
    setPending(publish ? 'publish' : 'save')
    clearMessages()
    try {
      const result = await requestCatalog({
        url: `${adminEndpoints[category]}/${record.id}${publish ? '/publish' : ''}`,
        method: publish ? 'POST' : 'PUT',
        body: { revision: edit?.revision ?? record.revision, draft: prepareDraft(draft) },
      })
      if (!result.package) throw new Error('The server did not confirm this change. Reload the draft to check its status.')
      setCatalogs(previous => ({ ...previous, [category]: {
        ...previous[category], records: previous[category].records.map(item => item.id === record.id ? result.package : item),
      } }))
      discardEdit(editKey)
      setNotice(publish ? (marketing ? 'Published. Visitors now see the visible plans in this service group.' : 'Published. Visitors can now see this package.') : 'Draft saved.')
    } catch (failure) {
      handleFailure(failure)
    } finally {
      inFlight.current = false
      setPending('')
    }
  }

  async function signOut() {
    if (inFlight.current) return
    if (hasEdits && !window.confirm('Discard unsaved edits and sign out?')) return
    inFlight.current = true
    setPending('logout')
    clearMessages()
    try {
      await requestCatalog({ url: '/api/admin/auth/logout', method: 'POST', body: {} })
      setUser(null)
      setPortfolioDirty(false)
      setCatalogs(emptyCatalogs())
      setEdits({})
      setConflicts({})
      setPreview(false)
      setShowPassword(false)
      setSelections(initialSelections)
      setPlanSelections({})
      setCategory('website')
      setBilling('monthly')
    } catch (failure) {
      setError(failure.message || 'Sign-out could not be confirmed. Please try again.')
    } finally {
      inFlight.current = false
      setPending('')
    }
  }

  return (
    <div className={styles.page}>
      <div className={portfolio ? styles.portfolioContainer : styles.container}>
        <header className={styles.header}>
          {canEdit ? (
            <nav className={styles.sections} aria-label="Staff editors">
              <NavLink to="/admin" end>Packages</NavLink>
              <NavLink to="/admin/portfolio">Portfolio</NavLink>
            </nav>
          ) : <div>
            <p className={styles.eyebrow}>Seastem admin</p>
            <h1>{portfolio ? 'Portfolio editor' : 'Package editor'}</h1>
          </div>}
          {user && (
            <div className={styles.actions}>
              {!user.mustChangePassword && !showPassword && <button type="button" className={styles.secondary} disabled={Boolean(pending)} onClick={() => { clearMessages(); setShowPassword(true) }}>Change password</button>}
              <button type="button" className={styles.secondary} disabled={Boolean(pending)} onClick={signOut}>{pending === 'logout' ? 'Signing out…' : 'Sign out'}</button>
            </div>
          )}
        </header>
        {navigation.state === 'blocked' && (
          <dialog className={styles.leave} ref={warning} aria-labelledby="leave-editor" onCancel={() => navigation.reset()}>
            <p id="leave-editor">You have unsaved edits. Leave the editor?</p>
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={() => navigation.reset()}>Keep editing</button>
              <button type="button" className={styles.secondary} onClick={() => navigation.proceed()}>Discard and leave</button>
            </div>
          </dialog>
        )}
        {error && <p role="alert" className={styles.warning}>{error}</p>}
        {checkingSession ? (
          <section className={styles.signIn}><p role="status">Checking your session…</p></section>
        ) : sessionFailed ? (
          <section className={styles.signIn}>
            <h2>Unable to check your session</h2>
            <p>Retry to access the staff editor.</p>
            <button type="button" className={styles.secondary} onClick={() => {
              setCheckingSession(true); setSessionFailed(false); setError(''); setSessionAttempt(value => value + 1)
            }}>Retry connection</button>
          </section>
        ) : !user ? (
          <section className={styles.signIn}>
            <h2>Staff sign-in</h2>
            <p>Sign in to manage packages and portfolio projects.</p>
            {hasEdits && <p>Your unsaved edits are still here. Sign in again to continue.</p>}
            <PasswordSignIn onSignIn={signIn} busy={Boolean(pending)} />
        </section>
        ) : user.mustChangePassword || showPassword ? (
          <ChangePassword email={user.email} required={user.mustChangePassword} onChangePassword={changePassword}
            onCancel={() => { setShowPassword(false); clearMessages() }} busy={Boolean(pending)} />
        ) : portfolio ? null : (<>
          <h1 className={styles.srOnly}>Package editor</h1>
          <div className={styles.catalogControls}>
            <div className={styles.tiers} role="group" aria-label="Package catalog">
              {[['website', 'Website Services'], ['marketing', 'Marketing Services']].map(([value, label]) => (
                <button key={value} type="button" aria-pressed={category === value} disabled={Boolean(pending)}
                  onClick={() => { setCategory(value); setPreview(false); clearMessages() }}>{label}</button>
              ))}
            </div>
            {marketing && <div className={styles.tiers} role="group" aria-label="Marketing billing type">
              {billingModes.map(mode => (
                <button key={mode.id} type="button" aria-pressed={billing === mode.id} disabled={Boolean(pending)}
                  onClick={() => { setBilling(mode.id); setPreview(false); clearMessages() }}>{mode.name}</button>
              ))}
            </div>}
          </div>
          {catalog.error && record && <div className={styles.warning} role="alert">
            <p>{catalog.error}</p>
            <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => load()}>Retry loading this catalog</button>
          </div>}
          {catalog.status === 'loading' || catalog.status === 'idle' ? (
          <section className={styles.signIn}><p role="status">Loading packages…</p></section>
        ) : !record ? (
          <section className={styles.signIn}>
            <h2>{marketing ? 'Marketing packages are unavailable' : 'Website packages are unavailable'}</h2>
            <p role="status">{catalog.error || 'No package drafts are available in this catalog yet.'}</p>
            <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => load(true)}>Reload packages</button>
          </section>
        ) : (
            <div className={styles.workspace}>
              <aside className={styles.navPanel} aria-labelledby="admin-types">
                <h2 id="admin-types">{marketing ? 'Marketing services' : 'Website types'}</h2>
                <div className={styles.typeList}>
                  {availableRecords.map(item => (
                    <button key={item.id} type="button" aria-pressed={item.id === selected} disabled={Boolean(pending)}
                      onClick={() => { setSelections(previous => ({ ...previous, [marketing ? billing : 'website']: item.id })); setPreview(false); clearMessages() }}>
                      <span>{item.draft.name || packageNames[item.id] || marketingGroups.find(group => group.id === item.id)?.name}</span>
                      <small>{edits[category + ':' + item.id] ? 'Unsaved edits' : publicationStatus(item, marketing)}</small>
                    </button>
                  ))}
                </div>
              </aside>
              <section className={styles.panel} aria-labelledby="admin-package">
                <header className={styles.panelHeader}>
                  <div>
                    <p className={styles.meta}>{publicationStatus(record, marketing)}{edit ? ' · Unsaved edits' : ''}</p>
                    <h2 id="admin-package">{draft.name || packageNames[record.id]}</h2>
                    {marketing && <p className={styles.help}>{billing === 'monthly' ? 'Monthly packages' : 'One-time services'}</p>}
                  </div>
                  <div className={styles.actions}>
                    <button className={styles.secondary} type="button" onClick={() => setPreview(!preview)} disabled={Boolean(pending)}>
                      {preview ? 'Back to editing' : 'Preview'}
                    </button>
                    <button className={styles.secondary} type="button" disabled={!edit || stale || Boolean(pending)} onClick={() => commit(false)}>
                      {pending === 'save' ? 'Saving…' : 'Save draft'}
                    </button>
                    <button className={styles.primary} type="button" disabled={stale || Boolean(pending)} onClick={() => commit(true)}>
                      {pending === 'publish' ? 'Publishing…' : 'Publish'}
                    </button>
                  </div>
                </header>
                {stale && (
                  <div className={styles.warning} role="alert">
                    <p>A newer version of this package was saved. Copy any edits you want to keep, then reload the latest draft.</p>
                    <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => load(true)}>Reload latest draft</button>
                  </div>
                )}
                <p className={styles.feedback} role="status">{notice}</p>
                {preview ? <p className={styles.previewNote}>{marketing ? 'Draft preview appears below, including hidden plans. Prices marked “Price not set” need to be entered before a monthly plan is published.' : 'Draft preview appears below. You can try every tier and add-on before publishing.'}</p> : marketing ? (
                  <MarketingFields key={selected} draft={draft} onChange={trackDraft} disabled={Boolean(pending)}
                    selectedPlanId={planId} onSelectPlan={id => setPlanSelections(previous => ({ ...previous, [editKey]: id }))} />
                ) : (
                  <PackageFields key={selected} draft={draft} onChange={trackDraft} disabled={Boolean(pending)} />
                )}
              </section>
            </div>
        )}
        </>)}
        {portfolio && (canEdit || portfolioDirty || showPassword) && (
          <div hidden={!canEdit}>
            <PortfolioAdmin active={canEdit} onAuthError={onAuthError} onDirtyChange={setPortfolioDirty} />
          </div>
        )}
      </div>
      {user && !user.mustChangePassword && !showPassword && preview && draft && catalog.status === 'loaded' && (
        marketing ? <PackageSection key={editKey + ':' + planId} packages={[]} marketingPackages={[prepareDraft(draft)]}
          initialService="marketing" initialMarketingGroupId={selected} initialMarketingPlanId={planId} /> :
          <PackageSection key={editKey} packages={[prepareDraft(draft)]} />
      )}
    </div>
  )
}
