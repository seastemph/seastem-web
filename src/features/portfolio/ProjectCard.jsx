import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { imageUrl } from './api.js'
import { serviceLabels } from './model.js'
import styles from './ProjectCard.module.css'

export function ProjectCover({ project, admin = false }) {
  const { coverId, coverAlt, coverX = 50, coverY = 50, images } = project
  const [failedId, setFailedId] = useState(null)
  if (!coverId || failedId === coverId) {
    return (
      <div className={styles.cover} aria-hidden="true">
        <span className={styles.brand} />
        <svg viewBox="0 0 360 110" preserveAspectRatio="none">
          <path fill="#0e3e61" d="M0 9 Q55 0 147 34 T360 24V67H0Z" />
          <path fill="#fff" d="M0 25 Q55 14 148 47 T360 38V83H0Z" />
          <path fill="#bcd5e3" d="M0 35 Q55 25 155 58 T360 49V94H0Z" />
          <path fill="#e7f4fb" d="M0 53 Q55 39 155 73 T360 63V110H0Z" />
        </svg>
      </div>
    )
  }

  return (
    <img className={styles.cover} loading="lazy" src={imageUrl(coverId, admin, true)}
      alt={coverAlt || images?.find(image => image.id === coverId)?.alt || ''}
      style={{ objectPosition: `${coverX}% ${coverY}%` }}
      onError={() => setFailedId(coverId)} />
  )
}

export function ProjectArrow() {
  return (
    <svg width="26" height="18" viewBox="0 0 26 18" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
      <path d="M1 9h23m-7-7 7 7-7 7" />
    </svg>
  )
}

function ProjectLink({ project, onView }) {
  const { pathname, search } = useLocation()
  return (
    <Link className={styles.view} to={`/portfolio/${project.slug}`} state={{ portfolioReturn: pathname + search }}
      onClick={onView} aria-label={`View project ${project.name}`}>
      View project <ProjectArrow />
    </Link>
  )
}

export function ProjectCard({ project, admin = false, onView }) {
  const { industry, year, name, services, summary } = project
  const tags = serviceLabels(services)
  return (
    <article className={admin ? `${styles.card} ${styles.preview}` : styles.card}>
      <ProjectCover project={project} admin={admin} />
      <div className={styles.caption}>
        {(industry || year) && (
          <div className={styles.type}>
            {industry && <span>{industry}</span>}
            {industry && year && <span className={styles.dot} aria-hidden="true" />}
            {year && <span>{year}</span>}
          </div>
        )}
        <h2>{name}</h2>
        {tags.length > 0 && (
          <div className={styles.tags}>
            {tags.map(tag => <span key={tag}>{tag}</span>)}
          </div>
        )}
        {summary && <p>{summary}</p>}
        {admin ? (
          <button type="button" className={styles.view} onClick={onView}>
            View project <ProjectArrow />
          </button>
        ) : <ProjectLink project={project} onView={onView} />}
      </div>
    </article>
  )
}
