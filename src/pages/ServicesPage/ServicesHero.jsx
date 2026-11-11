import ServicesWave from './ServicesWave.jsx'
import useServicesReveal from './useServicesReveal.js'
import styles from './ServicesHero.module.css'

export default function ServicesHero() {
  const sectionRef = useServicesReveal()

  return (
    <section ref={sectionRef} className={styles.hero} aria-labelledby="services-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow} data-services-reveal="">The right support for your next wave</p>
        <h1 id="services-title" className={styles.title} data-services-reveal="">
          <span>Websites that connect.</span>{' '}
          <span>Marketing that moves.</span>
        </h1>
        <p className={styles.intro} data-services-reveal="">
          Build your online presence with website and marketing services designed around your business.
        </p>
        <div className={styles.action} data-services-reveal="">
          <a href="#types-of-services" className={styles.explore}>Explore Services and Packages</a>
        </div>
      </div>
      <ServicesWave />
    </section>
  )
}
