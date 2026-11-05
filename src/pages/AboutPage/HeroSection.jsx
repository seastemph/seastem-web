import SideWaves from './SideWaves.jsx'
import styles from './HeroSection.module.css'

export default function HeroSection() {
  return (
    <section className={styles.hero} aria-labelledby="about-title">
      <SideWaves />
      <div className={styles.copy}>
        <p className={styles.eyebrow}>WHO WE ARE</p>
        <h1 id="about-title" className={styles.title}>ABOUT US</h1>
        <p className={styles.intro}>
          We help small and growing businesses with websites, marketing, and
          automation. We understand your needs first, then recommend the right
          solutions with clear advice, reliable work, and dedicated support.
        </p>
      </div>
    </section>
  )
}
