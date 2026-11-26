import { useId, useState } from 'react'
import { Link } from 'react-router'
import useServicesReveal from '../../pages/ServicesPage/useServicesReveal.js'
import { addonGroups } from './addonGroups.js'
import { buildEstimate, formatPrice, quoteMessage } from './estimate.js'
import styles from './PackageEstimator.module.css'

const approaches = [
  { id: 'builder', name: 'Website Builder', description: 'A site built on a website platform, with pricing by tier.' },
  { id: 'custom', name: 'Custom-coded Website', description: 'A site coded for your requirements, priced after consultation.' },
]

function RadioCard({ name, value, selected, onSelect, children, className = '' }) {
  return (
    <label className={styles.choice + ' ' + className}>
      <input type="radio" name={name} value={value} checked={selected} onChange={onSelect} />
      <span className={styles.choiceBody}>{children}</span>
    </label>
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
              <span><strong>{group.name}</strong><small>{group.description}</small></span>
              <span className={styles.indicator} aria-hidden="true" />
            </summary>
            <div className={styles.groupItems}>
              {items.map(addon => {
                const included = tier.includedAddonIds.includes(addon.id)
                return included ? (
                  <div key={addon.id} className={styles.extraRow}>
                    <strong>{addon.name}</strong>
                    <span className={styles.included}>Included</span>
                  </div>
                ) : (
                  <label key={addon.id} className={styles.extraRow}>
                    <span><strong>{addon.name}</strong><small>{addon.recurring ? 'Recurring · quoted after consultation' : 'Quoted after consultation'}</small></span>
                    <input type="checkbox" checked={requestedIds.includes(addon.id)} onChange={() => onToggle(addon.id)} />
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
      <dd>{items.length ? items.map(item => <span key={item.id}>{item.name} · quoted after consultation</span>) : 'None selected'}</dd>
    </div>
  )
}

function EstimateSummary({ estimate, id, preview }) {
  const action = estimate.custom ? 'Request a custom quote' : 'Request a quote'
  return (
    <aside id={id} tabIndex={-1} aria-labelledby={id + '-title'} className={styles.summary}>
      <p className={styles.kicker}>Your next wave</p>
      <h3 id={id + '-title'}>{estimate.website || 'Website package'}</h3>
      <p className={styles.subtitle}>{estimate.custom ? 'Custom-coded Website' : (estimate.tier.name || 'Package tier') + ' · Website Builder'}</p>
      <div className={styles.cost}>
        <span>{estimate.custom ? 'Custom build estimate' : 'One-time build from'}</span>
        <strong>{estimate.custom ? 'Quoted after consultation' : estimate.price}</strong>
      </div>
      {estimate.custom ? (
        <p className={styles.customNote}>Tell us about your page, the functionality you need, and your timeline so we can prepare a tailored estimate.</p>
      ) : (
        <>
          <dl className={styles.breakdown}>
            <div><dt>Base package</dt><dd>{estimate.price}</dd></div>
            <RequestedItems label="Optional additions" items={estimate.additions} />
            <RequestedItems label="Recurring services" items={estimate.recurring} />
          </dl>
          <div className={styles.inclusions}>
            <h4>What’s included</h4>
            <ul>{estimate.tier.inclusions.filter(Boolean).map((line, index) => <li key={index}>{line}</li>)}</ul>
          </div>
          <p className={styles.scope}>One design direction. Client supplies business facts and brand assets.</p>
        </>
      )}
      {preview ? (
        <button className={styles.cta} type="button" disabled>{action}</button>
      ) : (
        <Link className={styles.cta} to="/contact#contact-form" state={{ quoteMessage: quoteMessage(estimate) }}>
          {action}<span aria-hidden="true">→</span>
        </Link>
      )}
      <p className={styles.disclaimer}>Final scope and pricing are confirmed after consultation. Hosting, domains, subscriptions, and maintenance are quoted separately.</p>
    </aside>
  )
}

function WebsiteEstimate({ website, preview }) {
  const id = useId()
  const summaryId = id + '-estimate'
  const [approach, setApproach] = useState('builder')
  const [currency, setCurrency] = useState('PHP')
  const [tierId, setTierId] = useState('starter')
  const [requestedIds, setRequestedIds] = useState([])
  const tier = website.tiers.find(item => item.id === tierId) ?? website.tiers[0]
  const estimate = buildEstimate(website, approach, tier, currency, requestedIds)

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
        <div className={styles.websiteHeading}>
          <h3 className={styles.websiteName}>{website.name || 'Website package'}</h3>
          <a href={'#' + summaryId} className={styles.viewEstimate}>View estimate <span aria-hidden="true">↓</span></a>
        </div>
        <fieldset>
          <legend>Build approach</legend>
          <div className={styles.approaches}>
            {approaches.map(option => (
              <RadioCard key={option.id} name={id + '-approach'} value={option.id}
                selected={option.id === approach} onSelect={() => setApproach(option.id)}>
                <strong>{option.name}</strong><small>{option.description}</small>
              </RadioCard>
            ))}
          </div>
        </fieldset>
        {approach === 'builder' && (
          <>
            <div className={styles.tierHeading}>
              <h4 id={id + '-tiers'}>Choose your tier</h4>
              <fieldset className={styles.currency}>
                <legend className={styles.visuallyHidden}>Estimate currency</legend>
                {['PHP', 'USD'].map(option => (
                  <RadioCard key={option} name={id + '-currency'} value={option}
                    selected={currency === option} onSelect={() => setCurrency(option)}>{option}</RadioCard>
                ))}
              </fieldset>
            </div>
            <fieldset aria-labelledby={id + '-tiers'}>
              <div className={styles.tiers}>
                {website.tiers.map(option => (
                  <RadioCard key={option.id} name={id + '-tier'} value={option.id} selected={tier.id === option.id}
                    className={styles.tier} onSelect={() => chooseTier(option)}>
                    <strong>{option.name || 'Package tier'}</strong>
                    <small className={styles.from}>From</small>
                    <span className={styles.tierPrice}>{formatPrice(option.prices[currency], currency)}</span>
                    <span className={styles.highlights}>{option.highlights.filter(Boolean).map((line, index) => <span key={index}>{line}</span>)}</span>
                    <span className={styles.selection}>{tier.id === option.id ? 'Selected' : 'Choose'}</span>
                  </RadioCard>
                ))}
              </div>
            </fieldset>
            <Extras addons={website.addons} tier={tier} requestedIds={requestedIds} onToggle={toggleAddon} />
          </>
        )}
      </div>
      <EstimateSummary id={summaryId} estimate={estimate} preview={preview} />
      <p role="status" className={styles.visuallyHidden}>
        {estimate.custom ? 'Custom-coded Website. Quoted after consultation.' :
          estimate.tier.name + '. One-time build from ' + estimate.price + '. Extras requested: ' + (estimate.additions.length + estimate.recurring.length) + '.'}
      </p>
    </div>
  )
}

export default function PackageEstimator({ packages, preview }) {
  const [websiteId, setWebsiteId] = useState(packages[0].id)
  const website = packages.find(item => item.id === websiteId) ?? packages[0]
  const id = useId()
  const ref = useServicesReveal()
  return (
    <div ref={ref} className={styles.estimator}>
      <div data-services-reveal="">
        {packages.length > 1 && (
          <fieldset className={styles.websites}>
            <legend>Choose your website</legend>
            <div>{packages.map(item => (
              <RadioCard key={item.id} name={id + '-website'} value={item.id}
                selected={website.id === item.id} onSelect={() => setWebsiteId(item.id)}>{item.name}</RadioCard>
            ))}</div>
          </fieldset>
        )}
        <WebsiteEstimate key={website.id} website={website} preview={preview} />
      </div>
    </div>
  )
}
