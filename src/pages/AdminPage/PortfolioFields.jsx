import { useId, useRef } from 'react'
import { categoriesFor, linkTypes, serviceGroups } from '../../features/portfolio/model.js'
import styles from './PortfolioAdmin.module.css'

export function Field({ label, count, error, control: Control = 'input', onChange, ...props }) {
  const id = useId()
  return (
    <div className={styles.field}>
      <div className={styles.line}>
        <label htmlFor={id}>{label}</label>
        {count && <small id={id + '-count'}>{count}</small>}
      </div>
      <Control {...props} id={id} aria-invalid={error ? true : undefined}
        aria-describedby={error ? id + '-error' : count ? id + '-count' : undefined}
        onChange={event => onChange(event.target.value)} />
      {error && <span id={id + '-error'} className={styles.error}>{error}</span>}
    </div>
  )
}

export function PortfolioBasics({ draft, update, errors }) {
  const categories = categoriesFor(draft.services)
  const groups = serviceGroups.filter(group => categories.includes(group.id)).map(group => group.name)
  function toggle(id, checked) {
    update({ services: checked ? [...draft.services, id] : draft.services.filter(service => service !== id) })
  }

  return <>
    <Field label="Project name" value={draft.name} name="name" error={errors.name} maxLength={100}
      placeholder="Enter a project name" onChange={name => update({ name })} />
    <Field label="Short description" count={draft.summary.length + ' / 120'}
      control="textarea" rows={2} maxLength={120} placeholder="What did you create for this project?"
      value={draft.summary} error={errors.summary} onChange={summary => update({ summary })} />
    <fieldset aria-describedby="portfolio-filters">
      <legend>Services involved</legend>
      <div className={styles.services}>
        {serviceGroups.map(group => <div key={group.id}>
          <small>{group.name}</small>
          {group.services.map(service => <label className={styles.check} key={service.id}>
            <input type="checkbox" checked={draft.services.includes(service.id)} aria-invalid={errors.services ? true : undefined}
              onChange={event => toggle(service.id, event.target.checked)} />
            {service.name}
          </label>)}
        </div>)}
      </div>
      <div className={styles.categories} id="portfolio-filters" aria-live="polite">
        {errors.services ? <span className={styles.error}>{errors.services}</span> :
          groups.length ? <>Appears in <strong>{groups.join(' and ')}</strong>.</> : 'Choose at least one service before publishing.'}
      </div>
    </fieldset>
  </>
}

function ProjectLinks({ links, update, errors }) {
  const rows = useRef(null)
  function add() {
    update({ links: [...links, { type: 'website', label: '', url: '' }] })
    requestAnimationFrame(() => rows.current?.lastElementChild?.querySelector('select')?.focus())
  }
  function change(index, patch) {
    update({ links: links.map((item, i) => i === index ? { ...item, ...patch } : item) })
  }

  return (
    <details>
      <summary>Project links <small>Optional</small></summary>
      <div className={styles.stack}>
        <div ref={rows} className={styles.stack}>
          {!links.length && <small>Add a website, Figma design, PDF, social profile or custom link.</small>}
          {links.map((item, i) => {
            const prefix = 'links.' + i
            return <div className={styles.link} key={i}>
              <div className={styles.pair}>
                <Field control="select" label="Link type" value={item.type} error={errors[prefix + '.type']}
                  onChange={type => change(i, { type })}>
                  {linkTypes.map(type => <option key={type.id} value={type.id}>{type.id === 'other' ? 'Custom link' : type.name}</option>)}
                </Field>
                <Field label="Button text" maxLength={60} value={item.label} error={errors[prefix + '.label']}
                  placeholder={linkTypes.find(type => type.id === item.type)?.name} onChange={label => change(i, { label })} />
              </div>
              <Field label="Link address" type="url" value={item.url} maxLength={2048} placeholder="https://…"
                error={errors[prefix + '.url']} onChange={url => change(i, { url })} />
              {item.type === 'figma' && <small>Set sharing to “Can view” in Figma before copying the link.</small>}
              {item.type === 'download-pdf' && <small>Use a direct PDF download link. If the PDF opens in a browser, choose View PDF.</small>}
              <button className={styles.danger} onClick={() => update({ links: links.filter((_, index) => i !== index) })}>
                Remove link
              </button>
            </div>
          })}
        </div>
        {errors.links && <span className={styles.error}>{errors.links}</span>}
        <div>{links.length < 8 ? <button onClick={add}>+ Add a link</button> : <small>Maximum of 8 links reached.</small>}</div>
      </div>
    </details>
  )
}

const sections = {
  overview: 'Project overview', challenge: 'Challenge', solution: 'Our solution', results: 'Results', quote: 'Client testimonial',
}

export function PortfolioExtras({ draft, update, errors }) {
  function binding(key) {
    return { value: draft[key], error: errors[key], onChange: value => update({ [key]: value }) }
  }

  return <>
    <ProjectLinks links={draft.links} update={update} errors={errors} />
    <details>
      <summary>More details <small>Optional</small></summary>
      <div className={styles.stack}>
        <div className={styles.pair}>
          <Field label="Industry" maxLength={100} {...binding('industry')} />
          <Field label="Year" inputMode="numeric" maxLength={4} {...binding('year')} />
        </div>
        <Field label="Client name" maxLength={100} {...binding('client')} />
        <Field control="select" label="Gallery layout" {...binding('layout')}>
          <option value="grid">Grid</option>
          <option value="full">Full width</option>
          <option value="carousel">Carousel</option>
        </Field>
        {Object.entries(sections).map(([key, label]) => (
          <Field key={key} control="textarea" label={label} rows={2} maxLength={key === 'quote' ? 1500 : 4000} {...binding(key)} />
        ))}
        <fieldset className={styles.position}>
          <legend>Portfolio placement</legend>
          <label className={styles.check}>
            <input type="checkbox" checked={draft.featured} onChange={event => update({ featured: event.target.checked })} />
            Feature this project
          </label>
          <Field label="Display order" type="number" name="order" inputMode="numeric" min="0" max="9999" step="1"
            value={draft.order} onChange={value => update({ order: value === '' ? '' : Number(value) })}
            placeholder="0" error={errors.order} />
          <small>Featured projects appear first. Lower numbers come first within each group. Publish to apply changes.</small>
        </fieldset>
      </div>
    </details>
  </>
}
