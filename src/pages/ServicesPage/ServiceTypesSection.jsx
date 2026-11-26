import { Link } from 'react-router'
import ServicesIllustration from './ServicesIllustration.jsx'
import useServicesReveal from './useServicesReveal.js'
import styles from './ServiceTypesSection.module.css'

const serviceTypes = [
  {
    id: 'website-services',
    name: 'Website Services',
    description: 'Build a modern, reliable website that tells your story and supports your goals.',
    services: ['UI/UX Design', 'Website Applications', 'Custom Applications'],
    illustration: 'website',
    alt: 'A website layout with a mobile preview and a code symbol.',
    to: '/services#packages',
    action: 'Explore website packages',
  },
  {
    id: 'marketing-services',
    name: 'Marketing Services',
    description: 'Grow your reach, engage your audience, and create momentum online.',
    services: ['Social Media Management', 'Search Engine Optimization', 'Email Marketing', 'Brand & Design'],
    illustration: 'marketing',
    alt: 'A marketing dashboard with social, search, email, and advertising symbols.',
    to: '/contact#contact-form',
    action: 'Discuss marketing services',
  },
]

export default function ServiceTypesSection() {
  const sectionRef = useServicesReveal()

  return (
    <section ref={sectionRef} className={styles.section} id="types-of-services" aria-labelledby="service-types-heading">
      <h2 className={styles.heading} data-services-reveal="" id="service-types-heading">Types of services</h2>
      {serviceTypes.map(({ id, name, description, services, illustration, alt, to, action }) => (
        <article key={id} id={id} aria-labelledby={id + '-heading'} className={styles.row}>
          <header className={styles.intro} data-services-reveal="">
            <h3 id={id + '-heading'}>{name}</h3>
            <p>{description}</p>
          </header>
          <ServicesIllustration className={styles.art} data-services-reveal="" variant={illustration} label={alt} />
          <div className={styles.details} data-services-reveal="">
            <h4>Services Included</h4>
            <ul>
              {services.map(service => <li key={service}>{service}</li>)}
            </ul>
            <Link className={styles.action} to={to}>{action}</Link>
          </div>
        </article>
      ))}
    </section>
  )
}
