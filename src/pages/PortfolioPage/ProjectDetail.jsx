import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { imageUrl, loadProject } from '../../features/portfolio/api.js'
import { linkError, linkTypes, serviceLabels } from '../../features/portfolio/model.js'
import { ProjectArrow } from '../../features/portfolio/ProjectCard.jsx'
import { PortfolioBanner } from './PortfolioBanner.jsx'
import styles from './ProjectDetail.module.css'

const sections = [
  ['overview', 'Project overview'], ['challenge', 'The challenge'],
  ['solution', 'Our solution'], ['results', 'Results'],
]

function GalleryImage({ image, admin, eager, onExpand }) {
  const [failed, setFailed] = useState(false)
  return (
    <figure>
      {failed ? <p>Image unavailable. {image.alt}</p> : (
        <button type="button" className={styles.expand} onClick={onExpand}
          aria-label={'Enlarge image — ' + image.alt}>
          <img loading={eager ? 'eager' : 'lazy'} src={imageUrl(image.id, admin)}
            alt={image.alt} onError={() => setFailed(true)} />
        </button>
      )}
      {image.caption && <figcaption>{image.caption}</figcaption>}
    </figure>
  )
}

function Gallery({ images, layout, admin }) {
  const [slide, setSlide] = useState(0)
  const [expanded, setExpanded] = useState(null)
  const viewer = useRef(null)
  const carousel = layout === 'carousel' && images.length > 1
  const grid = layout === 'grid' && images.length > 1
  const step = by => setSlide(current => (current + by + images.length) % images.length)

  return (
    <section aria-label="Project gallery" className={styles.gallery}>
      {carousel && (
        <div className={styles.controls} onKeyDown={event => {
          if (event.key === 'ArrowRight') step(1)
          if (event.key === 'ArrowLeft') step(-1)
        }}>
          <button type="button" onClick={() => step(-1)}>← Previous</button>
          <span aria-live="polite" aria-atomic="true">{slide + 1} of {images.length}</span>
          <button type="button" onClick={() => step(1)}>Next →</button>
        </div>
      )}
      <div className={grid ? styles.grid : styles.full}>
        {(carousel ? [images[slide]] : images).map((image, index) => (
          <GalleryImage key={image.id} image={image} admin={admin} eager={index === 0}
            onExpand={() => {
              setExpanded(image)
              viewer.current.showModal()
            }} />
        ))}
      </div>
      <dialog className={styles.viewer} aria-label="Enlarged project image" ref={viewer}
        onClose={() => setExpanded(null)} onClick={event => {
          if (event.target === viewer.current) viewer.current.close()
        }}>
        <form method="dialog"><button type="submit">Close ×</button></form>
        {expanded && <img src={imageUrl(expanded.id, admin)} alt={expanded.alt} />}
      </dialog>
    </section>
  )
}

function ProjectLinks({ links }) {
  const valid = links.filter(link => !linkError(link.type, link.url))
  if (!valid.length) return null
  return (
    <div className={styles.links}>
      {valid.map(({ type, label, url }, i) => (
        <a key={i} href={url} target="_blank" rel="noopener noreferrer" download={type === 'download-pdf' || undefined}>
          {label || linkTypes.find(item => item.id === type)?.name}
          <span aria-hidden="true">{type === 'download-pdf' ? '↓' : '↗'}</span>
        </a>
      ))}
    </div>
  )
}

export function ProjectContent({ project, admin = false }) {
  const { industry, year, client, name, services, summary, images, layout, links, quote } = project
  const Title = admin ? 'h2' : 'h1'
  const Heading = admin ? 'h3' : 'h2'
  return (
    <article className={styles.story}>
      <header className={styles.intro}>
        {(industry || year) && <p className={styles.meta}>{[industry, year].filter(Boolean).join('  •  ')}</p>}
        <Title className={styles.title}>{name || 'Untitled project'}</Title>
        {client && <p className={styles.client}>{client}</p>}
        {services.length > 0 && <div className={styles.tags}>
          {serviceLabels(services).map(label => <span key={label}>{label}</span>)}
        </div>}
        {summary && <p className={styles.summary}>{summary}</p>}
      </header>
      {images.length > 0 && <Gallery images={images} layout={layout} admin={admin} />}
      {sections.map(([field, heading]) => project[field] && (
        <section key={field} className={styles.text}>
          <Heading>{heading}</Heading>
          <p>{project[field]}</p>
        </section>
      ))}
      {quote && <section className={styles.text}>
        <Heading>Client testimonial</Heading>
        <blockquote>{quote}</blockquote>
      </section>}
      <ProjectLinks links={links} />
    </article>
  )
}

function ReturnLink() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const fromList = /^\/portfolio\/?(?:\?|$)/.test(state?.portfolioReturn)
  return (
    <Link className={styles.back} to={fromList ? state.portfolioReturn : '/portfolio'}
      onClick={event => {
        if (fromList && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
          event.preventDefault()
          navigate(-1)
        }
      }}>
      <ProjectArrow /> Back to portfolio
    </Link>
  )
}

function ProjectPage({ slug }) {
  const [project, setProject] = useState(null)
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    loadProject(slug, controller.signal).then(result => {
      if (controller.signal.aborted) return
      setProject(result)
      document.title = result.name + ' | Seastem Portfolio'
      document.querySelector('meta[name="description"]').content = result.summary
      document.querySelector('meta[name="robots"]').content = 'index, follow'
    }).catch(failure => {
      if (!controller.signal.aborted) setError(failure)
    })
    return () => controller.abort()
  }, [slug, retry])

  return (
    <>
      <div className={styles.page}>
        <ReturnLink />
        {project ? <ProjectContent project={project} /> : error ? (
          <section className={styles.message} role="alert">
            {error.status === 404 ? (
              <>
                <h1>Project unavailable</h1>
                <p>This project may have moved or is no longer public.</p>
              </>
            ) : (
              <>
                <h1>We couldn’t load this project</h1>
                <button type="button" onClick={() => { setError(null); setRetry(count => count + 1) }}>Try again</button>
              </>
            )}
          </section>
        ) : <p className={styles.message} role="status">Loading project…</p>}
      </div>
      <PortfolioBanner />
    </>
  )
}

export default function ProjectDetail() {
  const { slug } = useParams()
  return <ProjectPage key={slug} slug={slug} />
}
