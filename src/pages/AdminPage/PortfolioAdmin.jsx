import { useEffect, useEffectEvent, useRef, useState } from 'react'
import logo from '../../assets/brand/seastem-logo.svg'
import { ProjectCover } from '../../features/portfolio/ProjectCard.jsx'
import { loadAdminProjects, projectAction } from '../../features/portfolio/api.js'
import { emptyProject, serviceLabels } from '../../features/portfolio/model.js'
import { PortfolioEditor } from './PortfolioEditor.jsx'
import styles from './PortfolioAdmin.module.css'

const filters = {
  active: 'All active projects', draft: 'Drafts', published: 'Published',
  changes: 'Published with draft changes', archived: 'Archived',
}

function projectStatus(record) {
  if (record.archived) return 'Archived'
  if (!record.publishedAt) return 'Draft'
  return record.revision === record.publishedRevision ? 'Published' : filters.changes
}

function matches(record, filter, query) {
  if (record.archived !== (filter === 'archived')) return false
  if (filter === 'draft' && record.publishedAt) return false
  if (filter === 'published' && !record.publishedAt) return false
  if (filter === 'changes' && projectStatus(record) !== filters.changes) return false
  const { name, industry, client, summary, year, services } = record.draft
  return [name, industry, client, summary, year, ...serviceLabels(services)]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase())
}

function displayOrder(a, b) {
  return Number(b.draft.featured) - Number(a.draft.featured) ||
    a.draft.order - b.draft.order || (b.publishedAt || '').localeCompare(a.publishedAt || '')
}

function ProjectRow({ record, edit, act }) {
  const { draft, archived, publishedAt } = record
  return (
    <article className={`${styles.surface} ${styles.row}`}>
      <div className={styles.thumbnail}><ProjectCover project={draft} admin /></div>
      <div>
        <h3>{draft.name || 'Untitled project'}</h3>
        <div className={styles.actions}>
          <span className={styles.hint}>{projectStatus(record)}</span>
          {publishedAt && !archived && <a className={styles.liveLink}
            href={'/portfolio/' + encodeURIComponent(record.slug)} target="_blank" rel="noopener noreferrer">
            View live project ↗
          </a>}
        </div>
        {!archived && <div>
          <button className={styles.placement} onClick={() => edit(record, true)}>
            {draft.featured ? 'Featured · ' : ''}Display order {draft.order}
          </button>
        </div>}
      </div>
      <div className={styles.actions}>
        {archived ? <>
          <button onClick={() => act(record, 'restore')}>Restore as draft</button>
          <button className={styles.danger} onClick={() => act(record, 'delete')}>Delete permanently</button>
        </> : <>
          <button onClick={() => edit(record)}>Edit</button>
          {publishedAt && <button onClick={() => act(record, 'unpublish')}>Unpublish</button>}
          <button className={styles.plain} onClick={() => act(record, 'archive')}>Archive</button>
        </>}
      </div>
    </article>
  )
}

export function PortfolioAdmin({ onAuthError, onDirtyChange, active = true }) {
  const [projects, setProjects] = useState(null)
  const [selection, setSelection] = useState(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('active')
  const [attempt, setAttempt] = useState(0)
  const [pending, setPending] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const heading = useRef(null)
  const editing = Boolean(selection)

  function report(failure) {
    if (failure.status === 401 || failure.status === 403) onAuthError(failure)
    setError(failure.status === 409 ? 'This project changed. Reload projects before trying again.' :
      failure.message || 'Could not load projects. Please try again.')
  }

  const loadFailed = useEffectEvent(report)
  useEffect(() => {
    if (!active || editing) return
    const controller = new AbortController()
    loadAdminProjects(controller.signal).then(records => {
      if (controller.signal.aborted) return
      setProjects(records)
      setError('')
    }).catch(failure => {
      if (!controller.signal.aborted) loadFailed(failure)
    }).finally(() => {
      if (!controller.signal.aborted) setPending(false)
    })
    return () => controller.abort()
  }, [active, attempt, editing])

  function edit(record, placement = false) {
    setSelection({ record, placement })
    setError('')
    setNotice('')
  }

  function close(message = '') {
    onDirtyChange(false)
    setPending(true)
    setSelection(null)
    if (message) {
      setFilter('active')
      setQuery('')
      setNotice(message)
    }
    requestAnimationFrame(() => heading.current?.focus())
  }

  async function act(record, action) {
    const title = '“' + (record.draft.name || 'Untitled project') + '”'
    const confirm = {
      delete: 'Permanently delete ' + title + '? This cannot be undone.',
      archive: 'Archive ' + title + '? It will leave the portfolio. You can restore it as a draft.',
      unpublish: 'Unpublish ' + title + '? Its listing and project page will no longer be public.',
    }
    if (confirm[action] && !window.confirm(confirm[action])) return
    setPending(true)
    setNotice('')
    setError('')
    try {
      const updated = await projectAction(record.id, action, record.revision)
      setProjects(projects => updated ? projects.map(item => item.id === record.id ? updated : item) :
        projects.filter(item => item.id !== record.id))
      const results = { archive: ' archived.', restore: ' restored as a draft.', delete: ' permanently deleted.', unpublish: ' unpublished.' }
      setNotice(title + results[action])
    } catch (failure) {
      report(failure)
    } finally {
      setPending(false)
      heading.current?.focus()
    }
  }

  const visible = projects?.filter(record => matches(record, filter, query)).sort(displayOrder)
  return (
    <section className={styles.shell} aria-label="Portfolio editor">
      <header className={styles.bar}>
        <img src={logo} alt="Seastem" width="129" />
        <h1>Portfolio editor</h1>
      </header>
      <div className={styles.inside}>
        {selection ? (
          <PortfolioEditor {...selection} active={active} onClose={close} onDirtyChange={onDirtyChange}
            onAuthError={onAuthError} status={projectStatus} />
        ) : (
          <fieldset disabled={pending} className={`${styles.controls} ${styles.stack}`}>
            <div className={styles.line}>
              <h2 tabIndex={-1} ref={heading}>Projects</h2>
              <button className={styles.solid} onClick={() => edit({ draft: emptyProject() })}>+ Add project</button>
            </div>
            <div className={styles.filters}>
              <label>Search projects
                <input type="search" placeholder="Name, client or service" value={query} onChange={event => setQuery(event.target.value)} />
              </label>
              <label>Status
                <select value={filter} onChange={event => setFilter(event.target.value)}>
                  {Object.entries(filters).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            </div>
            {pending && <span role="status">{projects ? 'Updating projects…' : 'Loading projects…'}</span>}
            {notice && <span role="status" className={styles.success}>{notice}</span>}
            {error && <div role="alert" className={styles.line}>
              <span className={styles.error}>{error}</span>
              <button onClick={() => { setPending(true); setAttempt(count => count + 1) }}>Reload projects</button>
            </div>}
            {visible?.map(record => <ProjectRow key={record.id} record={record} edit={edit} act={act} />)}
            {!pending && !error && visible?.length === 0 && <div className={styles.surface} role="status">
              {query.trim() || filter !== 'active' ? 'No projects match this search and status.' : 'Add a project to get started.'}
            </div>}
          </fieldset>
        )}
      </div>
    </section>
  )
}
