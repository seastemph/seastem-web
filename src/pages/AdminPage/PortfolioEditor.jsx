import { useEffect, useRef, useState } from 'react'
import { ProjectCard } from '../../features/portfolio/ProjectCard.jsx'
import { loadAdminProjects, projectAction, saveProject } from '../../features/portfolio/api.js'
import { validateProject } from '../../features/portfolio/model.js'
import { ProjectContent } from '../PortfolioPage/ProjectDetail.jsx'
import { PortfolioBasics, PortfolioExtras } from './PortfolioFields.jsx'
import { PortfolioImages } from './PortfolioImages.jsx'
import styles from './PortfolioAdmin.module.css'

function reveal(fields, selector) {
  const inputs = fields?.querySelectorAll(selector)
  for (const input of inputs || []) {
    const section = input.closest('details')
    if (section) section.open = true
  }
  inputs?.[0]?.focus()
}

export function PortfolioEditor({ record, placement, active, onClose, onDirtyChange, onAuthError, status }) {
  const [saved, setSaved] = useState(record)
  const [draft, setDraft] = useState(record.draft)
  const [review, setReview] = useState(false)
  const [validation, setValidation] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [conflict, setConflict] = useState(false)
  const [pending, setPending] = useState('')
  const [uploading, setUploading] = useState(false)
  const editor = useRef(null)
  const header = useRef(null)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved.draft)
  const busy = Boolean(pending || uploading)
  const input = draft.order === '' ? { ...draft, order: 0 } : draft
  const { value, errors: issues } = validateProject(input, { publish: validation === 'publish' })
  const errors = validation ? { ...issues, ...fieldErrors } : fieldErrors

  useEffect(() => { onDirtyChange(dirty || busy) }, [dirty, busy, onDirtyChange])
  useEffect(() => {
    reveal(editor.current, placement ? '[name="order"]' : '[name="name"]')
  }, [placement])

  function clearMessages() {
    setNotice('')
    setError('')
    setFieldErrors({})
  }

  function update(changes) {
    clearMessages()
    setDraft(previous => ({ ...previous, ...changes }))
  }

  function showErrors() {
    setReview(false)
    requestAnimationFrame(() => reveal(editor.current, '[aria-invalid="true"]'))
  }

  function openReview() {
    if (busy) return
    clearMessages()
    setValidation('publish')
    if (Object.keys(validateProject(input, { publish: true }).errors).length) {
      showErrors()
      return
    }
    setReview(true)
    requestAnimationFrame(() => header.current?.focus())
  }

  function report(failure) {
    if (failure.status === 401 || failure.status === 403) onAuthError(failure)
    if (failure.status === 409 || failure.status === 404) {
      setConflict(true)
      setReview(false)
    } else {
      setError(failure.message || 'Could not save this project. Try again.')
    }
    if (failure.errors) {
      setFieldErrors(failure.errors)
      showErrors()
    }
  }

  async function reload() {
    if (dirty && !window.confirm('Discard your unsaved edits and load the latest version?')) return
    setPending('reload')
    clearMessages()
    try {
      const latest = (await loadAdminProjects()).find(item => item.id === saved.id)
      if (!latest || latest.archived) {
        onClose('This project is no longer active.')
        return
      }
      setDraft(latest.draft)
      setSaved(latest)
      setValidation('')
      setConflict(false)
      setNotice('Latest draft loaded.')
    } catch (failure) {
      report(failure)
    } finally {
      setPending('')
    }
  }

  async function commit(publish) {
    if (busy || conflict) return
    clearMessages()
    setValidation(publish ? 'publish' : 'draft')
    const checked = validateProject(input, { publish })
    if (Object.keys(checked.errors).length) {
      showErrors()
      return
    }
    setPending(publish ? 'publish' : 'save')
    try {
      let current = saved
      if (!current.id || dirty) {
        current = await saveProject(current.id, checked.value, current.revision)
        // Keep the new ID and revision even if the subsequent publish fails.
        setSaved(current)
        setDraft(current.draft)
        setNotice(current.publishedAt ? 'Draft saved. The published version is unchanged.' : 'Draft saved.')
      }
      if (publish) {
        await projectAction(current.id, 'publish', current.revision)
        onClose('“' + current.draft.name + '” published.')
      }
    } catch (failure) {
      report(failure)
    } finally {
      setPending('')
    }
  }

  function back() {
    if (review) {
      setReview(false)
      requestAnimationFrame(() => header.current?.focus())
    } else if (!dirty || window.confirm('Discard unsaved changes and return to Projects?')) {
      onClose()
    }
  }

  const fields = { draft, errors, update }
  return <>
    <div ref={header} tabIndex={-1} className={`${styles.controls} ${styles.line} ${styles.pageHead}`}>
      <div className={styles.actions}>
        <button className={styles.plain} disabled={busy} onClick={back}>
          {review ? '← Back to editor' : '← Projects'}
        </button>
        <h2>{review ? 'Review project' : saved.id ? 'Edit project' : 'Add project'}</h2>
      </div>
      <div className={styles.actions}>
        {review ? (
          <button className={styles.solid} disabled={busy || conflict} onClick={() => commit(true)}>
            {pending === 'publish' ? 'Publishing…' : saved.publishedAt ? 'Publish changes' : 'Publish project'}
          </button>
        ) : <>
          <button disabled={busy || conflict || (saved.id && !dirty)} onClick={() => commit(false)}>
            {pending === 'save' ? 'Saving…' : 'Save draft'}
          </button>
          <button className={styles.solid} disabled={busy} onClick={openReview}>Review project →</button>
        </>}
      </div>
    </div>
    {conflict && <div role="alert" className={`${styles.controls} ${styles.warning} ${styles.line}`}>
      This project changed elsewhere. Copy any edits you want to keep before reloading.
      <button disabled={busy} onClick={reload}>{pending === 'reload' ? 'Loading…' : 'Reload latest draft'}</button>
    </div>}
    {error && <p className={styles.warning} role="alert">{error}</p>}
    {notice && <p className={styles.success} role="status">{notice}</p>}
    {Object.keys(errors).length > 0 && <p role="alert" className={styles.error}>
      {errors.project || 'Check the highlighted fields before ' + (validation === 'publish' ? 'reviewing.' : 'saving.')}
    </p>}
    <div hidden={review}>
      <div className={styles.panes}>
        <fieldset ref={editor} disabled={Boolean(pending)} className={`${styles.surface} ${styles.stack} ${styles.controls}`}>
          <PortfolioBasics {...fields} />
          <PortfolioImages key={saved.revision} {...fields} active={active && !review && !pending}
            uploading={uploading} setUploading={setUploading} onAuthError={onAuthError} />
          <PortfolioExtras {...fields} />
        </fieldset>
        <aside className={styles.aside}>
          <div className={styles.line}>
            <h3>Live card preview</h3>
            <span className={styles.hint}>{dirty ? 'Unsaved changes' : status(saved)}</span>
          </div>
          <ProjectCard admin project={{ ...value, name: value.name || 'Project name',
            summary: value.summary || 'Your short description will appear here.' }} onView={openReview} />
          <span className={styles.hint}>{saved.publishedAt ?
            'Visitors will see the published version until you publish changes.' :
            'Save a draft at any time. Review it before publishing.'}</span>
        </aside>
      </div>
    </div>
    {review && <ProjectContent project={value} admin />}
  </>
}
