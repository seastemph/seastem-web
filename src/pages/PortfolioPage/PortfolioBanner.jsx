import { useId } from 'react'
import { Link } from 'react-router'
import LayeredWaves from '../../components/LayeredWaves.jsx'
import { ProjectArrow } from '../../features/portfolio/ProjectCard.jsx'
import contact from '../AboutPage/ContactUsSection.module.css'
import styles from './PortfolioPage.module.css'

export function PortfolioBanner() {
  const titleId = useId()
  return (
    <section className={`${contact.section} ${styles.banner}`} aria-labelledby={titleId}>
      <div className={contact.waves}><LayeredWaves isRunning={false} /></div>
      <div className={contact.content}>
        <div>
          <p className={contact.eyebrow}>Work with Seastem</p>
          <h2 className={contact.title} id={titleId}>Have a project in mind?</h2>
          <p className={contact.description}>Tell us about your idea and what you want to achieve.</p>
        </div>
        <Link className={contact.button} to="/contact">
          Contact us <ProjectArrow />
        </Link>
      </div>
    </section>
  )
}
