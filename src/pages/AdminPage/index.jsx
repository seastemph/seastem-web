import { useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import PackageSection from '../ServicesPage/PackageSection.jsx'
import PasswordSignIn from './PasswordSignIn.jsx'
import ChangePassword from './ChangePassword.jsx'
import PackageFields from './PackageFields.jsx'
import styles from './AdminPage.module.css'

const adminEndpoint = '/api/admin/packages'
const packageNames = {
  'landing-page': 'Landing Page', 'business-website': 'Business Website', 'booking-website': 'Booking Website',
}

function prepareDraft(draft) {
  const lines = values => values.map(value => value.trim()).filter(Boolean)
  return {
    ...draft,
    name: draft.name.trim(),
    tiers: draft.tiers.map(tier => ({
      ...tier, name: tier.name.trim(), highlights: lines(tier.highlights), inclusions: lines(tier.inclusions),
    })),
    addons: draft.addons.map(addon => ({ ...addon, name: addon.name.trim() })),
  }
}

async function requestCatalog({ url = adminEndpoint, method = 'GET', body, signal } = {}) {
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

function publicationStatus(record) {
  if (!record.published) return 'Unpublished'
  return JSON.stringify(record.draft) === JSON.stringify(record.published) ? 'Published' : 'Unpublished changes'
}

export default function AdminPage() {
  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionFailed, setSessionFailed] = useState(false)
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [records, setRecords] = useState([])
  const [selected, setSelected] = useState('landing-page')
  const [edits, setEdits] = useState({})
  const [conflicts, setConflicts] = useState({})
  const [preview, setPreview] = useState(false)
  const [pending, setPending] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  const record = records.find(item => item.id === selected)
  const edit = edits[selected]
  const draft = edit?.draft || record?.draft
  const stale = Boolean(conflicts[selected] || (edit && record && edit.revision !== record.revision))
  const hasEdits = Object.keys(edits).length > 0
  const navigation = useBlocker(hasEdits)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    requestCatalog({ url: '/api/admin/auth/session', signal: controller.signal }).then(result => {
      if (active) {
        const restored = readUser(result)
        setPending(restored.mustChangePassword ? '' : 'load')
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
    if (!user || user.mustChangePassword) return
    let active = true
    const controller = new AbortController()
    inFlight.current = true
    requestCatalog({ signal: controller.signal }).then(result => {
      if (!Array.isArray(result.packages)) throw new Error('The package catalog could not be loaded.')
      if (!active) return
      setRecords(result.packages)
      setSelected(previous => result.packages.some(item => item.id === previous) ? previous : result.packages[0]?.id || 'landing-page')
    }).catch(failure => {
      if (!active) return
      if (failure.code === 'password_change_required') setUser(previous => ({ ...previous, mustChangePassword: true }))
      else if (failure.status === 401 || failure.status === 403) setUser(null)
      setError(failure.message || 'The packages could not be loaded. Please try again.')
    }).finally(() => {
      if (active) { inFlight.current = false; setPending('') }
    })
    return () => { active = false; controller.abort(); inFlight.current = false }
  }, [user])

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
      discardEdit(selected)
      return
    }
    setEdits(previous => ({
      ...previous,
      [selected]: { revision: previous[selected]?.revision ?? record.revision, draft: next },
    }))
  }
  function handleFailure(failure) {
    if (failure.code === 'password_change_required') setUser(previous => ({ ...previous, mustChangePassword: true }))
    else if (failure.status === 401 || failure.status === 403) setUser(null)
    if (failure.status === 409) {
      setConflicts(previous => ({ ...previous, [selected]: true }))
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
      const result = await requestCatalog()
      if (!Array.isArray(result.packages)) throw new Error('The package catalog could not be loaded.')
      setRecords(result.packages)
      if (!result.packages.some(item => item.id === selected)) setSelected(result.packages[0]?.id || 'landing-page')
      if (reload) { discardEdit(selected); setNotice('Latest draft loaded.') }
    } catch (failure) {
      handleFailure(failure)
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
      setPending(signedIn.mustChangePassword ? '' : 'load')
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
      setUser(readUser(result))
      setPending('load')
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
        url: `${adminEndpoint}/${record.id}${publish ? '/publish' : ''}`,
        method: publish ? 'POST' : 'PUT',
        body: { revision: edit?.revision ?? record.revision, draft: prepareDraft(draft) },
      })
      if (!result.package) throw new Error('The server did not confirm this change. Reload the draft to check its status.')
      setRecords(previous => previous.map(item => item.id === record.id ? result.package : item))
      discardEdit(record.id)
      setNotice(publish ? 'Published. Visitors can now see this package.' : 'Draft saved.')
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
      setRecords([])
      setEdits({})
      setConflicts({})
      setPreview(false)
      setShowPassword(false)
      setSelected('landing-page')
    } catch (failure) {
      setError(failure.message || 'Sign-out could not be confirmed. Please try again.')
    } finally {
      inFlight.current = false
      setPending('')
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Seastem admin</p>
            <h1>Package editor</h1>
          </div>
          {user && (
            <div className={styles.actions}>
              {!user.mustChangePassword && !showPassword && <button type="button" className={styles.secondary} disabled={Boolean(pending)} onClick={() => { clearMessages(); setShowPassword(true) }}>Change password</button>}
              <button type="button" className={styles.secondary} disabled={Boolean(pending)} onClick={signOut}>{pending === 'logout' ? 'Signing out…' : 'Sign out'}</button>
            </div>
          )}
        </header>
        {navigation.state === 'blocked' && (
          <div className={styles.warning} role="alert">
            <p>You have unsaved edits. Leave the editor?</p>
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={() => navigation.reset()}>Keep editing</button>
              <button type="button" className={styles.secondary} onClick={() => navigation.proceed()}>Discard and leave</button>
            </div>
          </div>
        )}
        {error && <p role="alert" className={styles.warning}>{error}</p>}
        {checkingSession ? (
          <section className={styles.signIn}><p role="status">Checking your session…</p></section>
        ) : sessionFailed ? (
          <section className={styles.signIn}>
            <h2>Unable to check your session</h2>
            <p>Retry to securely access the package editor.</p>
            <button type="button" className={styles.secondary} onClick={() => {
              setCheckingSession(true); setSessionFailed(false); setError(''); setSessionAttempt(value => value + 1)
            }}>Retry connection</button>
          </section>
        ) : !user ? (
          <section className={styles.signIn}>
            <h2>Staff sign-in</h2>
            <p>Sign in to your Seastem account to edit and publish website packages.</p>
            {hasEdits && <p>Your unsaved edits are still here. Sign in again to continue.</p>}
            <PasswordSignIn onSignIn={signIn} busy={Boolean(pending)} />
        </section>
        ) : user.mustChangePassword || showPassword ? (
          <ChangePassword email={user.email} required={user.mustChangePassword} onChangePassword={changePassword}
            onCancel={() => { setShowPassword(false); clearMessages() }} busy={Boolean(pending)} />
        ) : pending === 'load' && !record ? (
          <section className={styles.signIn}><p role="status">Loading packages…</p></section>
        ) : !record ? (
          <section className={styles.signIn}>
            <h2>Packages are unavailable</h2>
            <p>Try reloading the package catalog.</p>
            <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => load(true)}>Reload packages</button>
          </section>
        ) : (
            <div className={styles.workspace}>
              <aside className={styles.navPanel} aria-labelledby="admin-types">
                <h2 id="admin-types">Website types</h2>
                <div className={styles.typeList}>
                  {records.map(item => (
                    <button key={item.id} type="button" aria-pressed={item.id === selected} disabled={Boolean(pending)}
                      onClick={() => { setSelected(item.id); setPreview(false); clearMessages() }}>
                      <span>{item.draft.name || packageNames[item.id]}</span>
                      <small>{edits[item.id] ? 'Unsaved edits' : publicationStatus(item)}</small>
                    </button>
                  ))}
                </div>
              </aside>
              <section className={styles.panel} aria-labelledby="admin-package">
                <header className={styles.panelHeader}>
                  <div>
                    <p className={styles.meta}>{publicationStatus(record)}{edit ? ' · Unsaved edits' : ''}</p>
                    <h2 id="admin-package">{draft.name || packageNames[record.id]}</h2>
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
                {preview ? <p className={styles.previewNote}>Draft preview appears below. You can try every tier and add-on before publishing.</p> : (
                  <PackageFields key={selected} draft={draft} onChange={trackDraft} disabled={Boolean(pending)} />
                )}
              </section>
            </div>
        )}
      </div>
      {user && !user.mustChangePassword && !showPassword && preview && draft && <PackageSection key={selected} packages={[prepareDraft(draft)]} />}
    </div>
  )
}
