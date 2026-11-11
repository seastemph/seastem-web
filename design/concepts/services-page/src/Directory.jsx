import { ContactBanner, Reveal, Waves } from './shared.jsx'
import { pillars } from './pillars.js'
import styles from './Directory.module.css'

export default function Directory() {
  return (
    <div className={styles.directory}>
      <section className={styles.overview} aria-labelledby="directory-title">
        <div className={styles.inner}>
          <Reveal className={styles.heading}>
            <h1 id="directory-title">Our services</h1>
            <p>Explore the ways we can help your business build its online presence, reach customers, and connect its tools.</p>
          </Reveal>
          <div className={styles.cards}>
            {pillars.map((pillar, index) => (
              <Reveal key={pillar.id} className={styles.cardEntry} delay={index * 100}>
                <a className={styles.card} href={`#services-${pillar.id}`} aria-labelledby={`summary-${pillar.id}`}>
                  <div className={styles.artwork}>
                    <img src={pillar.art} alt="" />
                  </div>
                  <div className={styles.cardText}>
                    <h2 id={`summary-${pillar.id}`}>{pillar.title}</h2>
                    <p>{pillar.intro}</p>
                    <span className={styles.cardLink}>View services <span aria-hidden="true">↓</span></span>
                  </div>
                </a>
              </Reveal>
            ))}
          </div>
        </div>
        <div className={styles.tide}><Waves variant="low" /></div>
      </section>

      <section className={styles.index} aria-labelledby="service-list-title">
        <div className={styles.inner}>
          <Reveal><h2 className={styles.indexHeading} id="service-list-title">Service directory</h2></Reveal>
          {pillars.map(pillar => (
            <section id={`services-${pillar.id}`} aria-labelledby={`details-${pillar.id}`} key={pillar.id}
              className={styles.detail} tabIndex={-1}>
              <Reveal className={styles.detailRow}>
                <h3 id={`details-${pillar.id}`}>{pillar.title}</h3>
                <ul className={styles.serviceList}>
                  {pillar.services.map(service => <li key={service}>{service}</li>)}
                </ul>
              </Reveal>
            </section>
          ))}
        </div>
      </section>

      <ContactBanner />
    </div>
  )
}
