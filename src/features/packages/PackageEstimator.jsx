import { useId, useState } from 'react'
import { Link } from 'react-router'
import useServicesReveal from '../../pages/ServicesPage/useServicesReveal.js'
import { addonGroups } from './addonGroups.js'
import { buildEstimate, formatPrice, quoteMessage } from './estimate.js'
import styles from './PackageEstimator.module.css'

const websiteTypes = [
  { id: 'landing-page', name: 'Landing Page' },
  { id: 'business-website', name: 'Business Website' },
  { id: 'booking-website', name: 'Booking Website' },
]

function RadioCard({ name, value, selected, onSelect, children, className = '' }) {
  return (
    <label className={styles.choice + ' ' + className}>
      <input type="radio" name={name} value={value} checked={selected} onChange={onSelect} />
      <span className={styles.choiceBody}>{children}</span>
    </label>
  )
}

function WebsiteChoices({ packages, website, onSelect, id }) {
  return (
    <fieldset className={styles.websites}>
      <legend>Choose your website</legend>
      <div className={styles.websiteGrid}>
        {websiteTypes.map(type => {
          const published = packages.find(item => item.id === type.id)
          const prices = published?.tiers.map(tier => tier.prices.PHP).filter(Number.isFinite) ?? []
          const body = (
            <>
              <span className={styles.websiteIcon} aria-hidden="true" />
              <span className={styles.websiteCopy}>
                <strong>{published?.name || type.name}</strong>
                <small>{prices.length ? <>From <span>{formatPrice(Math.min(...prices), 'PHP')}</span></> : 'Coming soon'}</small>
              </span>
            </>
          )
          return published ? (
            <RadioCard key={type.id} name={id + '-website'} value={type.id}
              selected={website.id === type.id} onSelect={() => onSelect(type.id)} className={styles.websiteChoice}>
              {body}
            </RadioCard>
          ) : (
            <div key={type.id} className={styles.websiteChoice + ' ' + styles.unavailable} aria-disabled="true">
              <span className={styles.choiceBody}>{body}</span>
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

function Extras({ addons, tier, requestedIds, onToggle }) {
  return (
    <div className={styles.extras}>
      <h4>Tailor your project</h4>
      {addonGroups.map(group => {
        const items = addons.filter(addon => addon.group === group.id)
        if (!items.length) return null
        return (
          <details key={group.id} className={styles.group}>
            <summary>
              <span><strong>{group.name}</strong><small>{group.description.replace(/\.$/, '')}</small></span>
              <span className={styles.indicator} aria-hidden="true" />
            </summary>
            <div className={styles.groupItems}>
              {items.map(addon => {
                const included = tier.includedAddonIds.includes(addon.id)
                return (
                  <label key={addon.id} className={styles.extraRow}>
                    <span><strong>{addon.name}</strong><small>{included ? 'Included' : addon.recurring ? 'Recurring · quoted after consultation' : 'Quoted after consultation'}</small></span>
                    <input className={styles.switch} type="checkbox" role="switch"
                      checked={included || requestedIds.includes(addon.id)} disabled={included}
                      aria-label={addon.name + (included ? ' (included)' : '')}
                      onChange={() => onToggle(addon.id)} />
                  </label>
                )
              })}
            </div>
          </details>
        )
      })}
    </div>
  )
}

function RequestedItems({ label, items }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{items.length ? items.map(item => <span key={item.id}>{item.name} · quoted after consultation</span>) : 'none selected'}</dd>
    </div>
  )
}

function EstimateSummary({ estimate, id, preview, currency, onCurrency }) {
  return (
    <aside id={id} tabIndex={-1} aria-labelledby={id + '-title'} className={styles.summary}>
      <p className={styles.kicker}>Your next wave</p>
      <h3 id={id + '-title'}>{estimate.website || 'Website package'}</h3>
      <p className={styles.subtitle}>{estimate.custom ? 'Through Coding' : (estimate.tier.name || 'Package tier') + ' • Website Builder'}</p>
      {!estimate.custom && (
        <fieldset className={styles.currency}>
          <legend className={styles.visuallyHidden}>Estimate currency</legend>
          {['PHP', 'USD'].map(option => (
            <RadioCard key={option} name={id + '-currency'} value={option}
              selected={currency === option} onSelect={() => onCurrency(option)}>{option}</RadioCard>
          ))}
        </fieldset>
      )}
      <div className={styles.cost}>
        <span className={styles.costLabel}>{estimate.custom ? 'Custom build estimate' : 'Estimated build cost'}</span>
        <strong className={estimate.custom ? styles.customPrice : undefined}>{estimate.custom ? 'Quoted after consultation' : estimate.price}</strong>
        {!estimate.custom && <span className={styles.costNote}>Starting package price • One-time build</span>}
      </div>
      {estimate.custom ? (
        <p className={styles.customNote}>Tell us about your website, the functionality you need, and your timeline so we can prepare a tailored estimate.</p>
      ) : (
        <>
          <dl className={styles.breakdown}>
            <div><dt>Base Package</dt><dd>{estimate.price}</dd></div>
            <RequestedItems label="Optional Additions" items={estimate.additions} />
            <RequestedItems label="Recurring Fees" items={estimate.recurring} />
          </dl>
          <div className={styles.inclusions}>
            <h4 className={styles.visuallyHidden}>What’s included</h4>
            <ul>{estimate.tier.inclusions.filter(Boolean).map((line, index) => <li key={index}>{line}</li>)}</ul>
          </div>
          <p className={styles.scope}>One design direction. Client supplies business facts and brand assets.</p>
        </>
      )}
      <p className={styles.help}>Need help choosing? <Link to="/contact#contact-form">Click here to contact us.</Link></p>
      {preview ? (
        <button className={styles.cta} type="button" disabled>Submit Quote</button>
      ) : (
        <Link className={styles.cta} to="/contact#contact-form" state={{ quoteMessage: quoteMessage(estimate) }}>Submit Quote</Link>
      )}
      <p className={styles.disclaimer}>Final scope and pricing confirmation after consultation. Hosting, domains, subscriptions and maintenance are quoted separately.</p>
    </aside>
  )
}

function WebsiteEstimate({ website, packages, onWebsite, preview }) {
  const id = useId()
  const summaryId = id + '-estimate'
  const [approach, setApproach] = useState('builder')
  const [currency, setCurrency] = useState('PHP')
  const [tierId, setTierId] = useState('starter')
  const [requestedIds, setRequestedIds] = useState([])
  const tier = website.tiers.find(item => item.id === tierId) ?? website.tiers[0]
  const estimate = buildEstimate(website, approach, tier, currency, requestedIds)

  function chooseWebsite(nextId) {
    setApproach('builder')
    setCurrency('PHP')
    setTierId('starter')
    setRequestedIds([])
    onWebsite(nextId)
  }

  function chooseTier(nextTier) {
    setTierId(nextTier.id)
    setRequestedIds(ids => ids.filter(selected => !nextTier.includedAddonIds.includes(selected)))
  }

  function toggleAddon(addonId) {
    setRequestedIds(ids => ids.includes(addonId) ? ids.filter(value => value !== addonId) : [...ids, addonId])
  }

  return (
    <div className={styles.columns}>
      <div className={styles.options}>
        <WebsiteChoices packages={packages} website={website} onSelect={chooseWebsite} id={id} />
        <div className={styles.startingPoint}>
          <h4>Find your starting point</h4>
          <a href={'#' + summaryId} className={styles.viewEstimate}>View estimate</a>
        </div>
        <div className={styles.approach}>
          <label htmlFor={id + '-approach'}>Build approach</label>
          <span className={styles.selectWrap}>
            <select id={id + '-approach'} value={approach} onChange={event => setApproach(event.target.value)}>
              <option value="builder">Website Builder</option>
              <option value="custom">Through Coding</option>
            </select>
          </span>
        </div>
        {approach === 'builder' ? (
          <>
            <fieldset>
              <legend className={styles.visuallyHidden}>Choose your tier</legend>
              <div className={styles.tiers} data-currency={currency}>
                {website.tiers.map(option => (
                  <RadioCard key={option.id} name={id + '-tier'} value={option.id} selected={tier.id === option.id}
                    className={styles.tier} onSelect={() => chooseTier(option)}>
                    <strong>{option.name || 'Package tier'}</strong>
                    <small className={styles.from}>Price starts at:</small>
                    <span className={styles.tierPrice}>{formatPrice(option.prices[currency], currency)}</span>
                    <small className={styles.international}>{currency === 'PHP' ? 'International: ' : 'Philippines: '}{formatPrice(option.prices[currency === 'PHP' ? 'USD' : 'PHP'], currency === 'PHP' ? 'USD' : 'PHP')}</small>
                    <span className={styles.selection}>{tier.id === option.id ? 'Selected' : 'Choose'}</span>
                  </RadioCard>
                ))}
              </div>
            </fieldset>
            <Extras key={website.id} addons={website.addons} tier={tier} requestedIds={requestedIds} onToggle={toggleAddon} />
          </>
        ) : (
          <div className={styles.codingNote}>
            <h4>A website built around your requirements</h4>
            <p>Choose a custom-coded website for the design and functionality your business needs. We’ll confirm the scope and prepare your quote after consultation.</p>
          </div>
        )}
      </div>
      <EstimateSummary id={summaryId} estimate={estimate} preview={preview} currency={currency} onCurrency={setCurrency} />
      <p role="status" className={styles.visuallyHidden}>
        {estimate.custom ? 'Through Coding. Quoted after consultation.' :
          estimate.tier.name + '. One-time build from ' + estimate.price + '. Extras requested: ' + (estimate.additions.length + estimate.recurring.length) + '.'}
      </p>
    </div>
  )
}

export default function PackageEstimator({ packages, preview }) {
  const [websiteId, setWebsiteId] = useState(packages[0].id)
  const website = packages.find(item => item.id === websiteId) ?? packages[0]
  const ref = useServicesReveal()
  return (
    <div ref={ref} className={styles.estimator}>
      <div data-services-reveal="">
        <WebsiteEstimate website={website} packages={packages} onWebsite={setWebsiteId} preview={preview} />
      </div>
    </div>
  )
}
