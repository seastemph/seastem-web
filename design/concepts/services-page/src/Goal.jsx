import { useRef, useState, useSyncExternalStore } from 'react'
import { Reveal, ServiceActions, Waves } from './shared.jsx'
import { pillars } from './pillars.js'
import styles from './Goal.module.css'

const smallScreen = '(max-width: 52rem)'

function watchScreen(update) {
  const query = window.matchMedia(smallScreen)
  query.addEventListener('change', update)
  return () => query.removeEventListener('change', update)
}

function isSmallScreen() {
  return window.matchMedia(smallScreen).matches
}

function PillarDetails({ pillar, mobile = false }) {
  const Heading = mobile ? 'h3' : 'h2'
  return (
    <div className={styles.details}>
      <div className={styles.description}>
        <Heading>{pillar.title}</Heading>
        <p>{pillar.intro}</p>
        <ul className={styles.serviceList}>
          {pillar.services.map(service => <li key={service}>{service}</li>)}
        </ul>
        <ServiceActions packagesHref={pillar.packagesHref ?? null} />
      </div>
      <div className={styles.illustration}>
        <img src={pillar.art} alt="" width="720" height="480" />
      </div>
    </div>
  )
}

function GoalTabs({ selected, choose }) {
  const buttons = useRef([])
  function handleKey(event, index) {
    let next
    switch (event.key) {
      case 'ArrowRight': next = (index + 1) % pillars.length; break
      case 'ArrowLeft': next = (index - 1 + pillars.length) % pillars.length; break
      case 'Home': next = 0; break
      case 'End': next = pillars.length - 1; break
      default: return
    }
    event.preventDefault()
    choose(next)
    buttons.current[next]?.focus()
  }

  return (
    <>
      <div className={styles.tabList} role="tablist" aria-label="Choose your goal">
        {pillars.map((pillar, index) => (
          <button
            key={pillar.id}
            ref={element => { buttons.current[index] = element }}
            role="tab" type="button"
            id={`goal-tab-${pillar.id}`} aria-controls={`goal-panel-${pillar.id}`}
            aria-selected={index === selected} tabIndex={index === selected ? 0 : -1}
            onClick={() => choose(index)} onKeyDown={event => handleKey(event, index)}
          >
            <span className={styles.marker} aria-hidden="true" />
            {pillar.goal}
          </button>
        ))}
      </div>
      <div className={styles.panelStack}>
        {pillars.map((pillar, index) => (
          <div
            key={pillar.id} className={styles.tabPanel} role="tabpanel"
            id={`goal-panel-${pillar.id}`} aria-labelledby={`goal-tab-${pillar.id}`}
            data-active={index === selected} aria-hidden={index !== selected} inert={index !== selected}
          >
            <PillarDetails pillar={pillar} />
          </div>
        ))}
      </div>
    </>
  )
}

export default function Goal() {
  const mobile = useSyncExternalStore(watchScreen, isSmallScreen, () => false)
  const [selected, setSelected] = useState(0)
  const [collapsed, setCollapsed] = useState(false)

  function choose(index) {
    setSelected(index)
    setCollapsed(false)
  }

  return (
    <div className={styles.page} data-concept="goal">
      <Reveal>
        <header className={styles.intro}>
          <div>
            <p className={styles.eyebrow}>Our services</p>
            <h1>What would you like help with?</h1>
          </div>
          <p className={styles.prompt}>Choose a goal to explore the services that fit your business.</p>
        </header>
      </Reveal>
      <Reveal>
        <section className={styles.explorer} aria-label="Services by business goal">
          {mobile ? (
            <div className={styles.disclosures}>
              {pillars.map((pillar, index) => {
                const open = index === selected && !collapsed
                return (
                  <div key={pillar.id} className={styles.disclosure}>
                    <h2>
                      <button
                        data-goal-disclosure="" type="button"
                        id={`goal-toggle-${pillar.id}`} aria-controls={`goal-detail-${pillar.id}`}
                        aria-expanded={open} onClick={() => open ? setCollapsed(true) : choose(index)}
                      >
                        {pillar.goal}
                        <span aria-hidden="true" className={styles.toggleIcon} />
                      </button>
                    </h2>
                    <div role="region" className={styles.mobilePanel}
                      id={`goal-detail-${pillar.id}`} aria-labelledby={`goal-toggle-${pillar.id}`} hidden={!open}>
                      <PillarDetails pillar={pillar} mobile />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : <GoalTabs choose={choose} selected={selected} />}
          <div className={styles.waveLines} aria-hidden="true"><Waves variant="lines" /></div>
        </section>
      </Reveal>
    </div>
  )
}
