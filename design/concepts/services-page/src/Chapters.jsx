import { ContactBanner, Reveal, Waves } from './shared.jsx'
import { pillars } from './pillars.js'
import styles from './Chapters.module.css'

function Chapter({ pillar, alternate }) {
  const chapterId = `chapter-${pillar.id}`

  return (
    <article
      id={chapterId}
      data-chapter={pillar.id}
      className={`${styles.chapter} ${alternate ? styles.alternate : ''}`}
      aria-labelledby={`${chapterId}-heading`}
    >
      <Reveal className={styles.spread}>
        <header className={styles.introduction}>
          <h2 id={`${chapterId}-heading`}>{pillar.title}</h2>
          <p>{pillar.intro}</p>
        </header>
        <div className={styles.illustration}>
          <img src={pillar.art} alt="" width="900" height="600" />
        </div>
        <ul className={styles.services} aria-label={`${pillar.title} services`}>
          {pillar.services.map(service => <li key={service}>{service}</li>)}
        </ul>
      </Reveal>
    </article>
  )
}

export default function Chapters() {
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="chapters-title">
        <Reveal className={styles.heroContent}>
          <div>
            <p className={styles.eyebrow}>Our services</p>
            <h1 id="chapters-title">Digital services for growing businesses</h1>
          </div>
          <nav className={styles.index} aria-label="Explore the service chapters">
            {pillars.map(pillar => (
              <a href={`#chapter-${pillar.id}`} key={pillar.id}>
                <span>{pillar.title}</span>
                <span aria-hidden="true">↓</span>
              </a>
            ))}
          </nav>
        </Reveal>
        <div className={styles.tide}><Waves variant="broad" /></div>
      </section>

      {pillars.map((pillar, index) => <Chapter key={pillar.id} pillar={pillar} alternate={index % 2 === 1} />)}
      <ContactBanner />
    </div>
  )
}
