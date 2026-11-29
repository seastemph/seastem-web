import { useId, useState } from 'react'
import { Link } from 'react-router'
import useServicesReveal from '../../pages/ServicesPage/useServicesReveal.js'
import { billingModes, marketingServices } from './definitions.js'
import { availableMarketingGroups, buildMarketingEstimate, lowestMarketingPrice, marketingPrice, marketingQuoteMessage, selectMarketingPlan } from './estimate.js'
import styles from './MarketingSelector.module.css'

function Choice({ name, value, selected, onSelect, children, className = '' }) {
  return (
    <label className={styles.choice + ' ' + className}>
      <input type="radio" name={name} value={value} checked={selected} onChange={onSelect} />
      <span className={styles.choiceBody}>{children}</span>
    </label>
  )
}

function ServiceChoices({ groups, billing, group, onSelect, currency, id }) {
  return (
    <fieldset className={styles.services}>
      <legend>Choose your service</legend>
      <div className={styles.serviceList}>
        {marketingServices.filter(service => billing === 'one-time' || service.id !== 'branding').map(service => {
          const available = groups.find(item => item.billing === billing && item.service === service.id)
          const body = <>
            <span>{available?.name || service.name}</span>
            {billing === 'monthly' && <small>{available ? <>{lowestMarketingPrice(available, currency) !== 'Price not set' && 'From '}
              <span>{lowestMarketingPrice(available, currency)}</span></> : 'Coming soon'}</small>}
            {billing === 'one-time' && !available && <small>Coming soon</small>}
          </>
          return available ? (
            <Choice key={service.id} name={id + '-service'} value={service.id} selected={group?.service === service.id}
              onSelect={() => onSelect(service.id)} className={styles.serviceChoice}>{body}</Choice>
          ) : (
            <div key={service.id} className={styles.serviceChoice + ' ' + styles.unavailable} aria-disabled="true">
              <span className={styles.choiceBody}>{body}</span>
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

function PlanChoices({ group, plan, onSelect, currency, id, preview }) {
  const monthly = group.billing === 'monthly'
  return (
    <fieldset>
      <legend className={styles.srOnly}>Choose your marketing plan</legend>
      <div className={styles.plans} data-monthly={monthly} data-count={group.plans.length} data-currency={currency}>
        {group.plans.map(option => (
          <Choice key={option.id} name={id + '-plan'} value={option.id} selected={plan.id === option.id}
            onSelect={() => onSelect(option.id)} className={styles.plan}>
            <strong>{option.name || 'Unnamed plan'}</strong>
            {monthly && <>
              <small className={styles.from}>Price starts at:</small>
              <span className={styles.planPrice} data-pending={!(option.prices?.[currency] > 0)}>{marketingPrice(option.prices?.[currency], currency)}</span>
              <small className={styles.international}>{currency === 'PHP' ? 'International: ' : 'Philippines: '}
                {marketingPrice(option.prices?.[currency === 'PHP' ? 'USD' : 'PHP'], currency === 'PHP' ? 'USD' : 'PHP')}</small>
            </>}
            {preview && !option.visible && <small className={styles.hiddenPlan}>Hidden draft</small>}
            <span className={styles.selection}>{plan.id === option.id ? 'Selected' : 'Choose'}</span>
          </Choice>
        ))}
      </div>
    </fieldset>
  )
}

function Summary({ estimate, currency, onCurrency, id, preview }) {
  const serviceName = estimate.service === 'Search Engine Optimization (SEO)' ? 'Search Engine Optimization' : estimate.service
  return (
    <aside id={id} tabIndex={-1} aria-labelledby={id + '-title'} className={styles.summary} data-monthly={estimate.monthly}>
      <p className={styles.kicker}>Your next wave</p>
      <h3 id={id + '-title'}>{estimate.monthly ? 'Monthly Package' : 'One-Time Service'}</h3>
      <p className={styles.subtitle}>{estimate.monthly ? estimate.plan + ' • ' + serviceName : serviceName}</p>
      <fieldset className={styles.currency}>
        <legend className={styles.srOnly}>{estimate.monthly ? 'Package currency' : 'Preferred quote currency'}</legend>
        {['PHP', 'USD'].map(option => (
          <Choice key={option} name={id + '-currency'} value={option} selected={currency === option}
            onSelect={() => onCurrency(option)}>{option}</Choice>
        ))}
      </fieldset>
      <div className={styles.cost}>
        <span className={styles.costLabel}>{estimate.monthly ? 'Recurring monthly service' : 'One-time project fee'}</span>
        <strong>{estimate.price}</strong>
        {estimate.monthly && <span className={styles.costNote}>{estimate.price === 'Price not set' ? 'Set prices in admin before publishing' : 'Starting package price • Monthly'}</span>}
      </div>
      <dl className={styles.breakdown}>
        <div><dt>Package</dt><dd>{estimate.monthly ? estimate.price : estimate.plan}</dd></div>
        <div><dt>Billing</dt><dd>{estimate.monthly ? 'Monthly' : 'One-Time'}</dd></div>
        {!estimate.monthly && <div><dt>Delivery</dt><dd>{estimate.delivery}</dd></div>}
      </dl>
      {estimate.monthly && estimate.inclusions.length > 0 && <div className={styles.summaryInclusions}>
        <h4 className={styles.srOnly}>Included in this plan</h4>
        <ul>{estimate.inclusions.slice(0, 2).map((line, index) => <li key={index}>{line}</li>)}</ul>
      </div>}
      <p className={styles.summaryNote}>{estimate.summaryNote || 'Add a summary note in the editor.'}</p>
      <p className={styles.help}>Need help choosing? <Link to="/contact#contact-form">Click here to contact us.</Link></p>
      {preview ? <button className={styles.cta} type="button" disabled>Request This Plan</button> : (
        <Link className={styles.cta} to="/contact#contact-form" state={{ quoteMessage: marketingQuoteMessage(estimate) }}>Request This Plan</Link>
      )}
      <p className={styles.disclaimer}>Final scope and pricing confirmation after consultation.</p>
    </aside>
  )
}

export default function MarketingSelector({ packages, preview = false, initialGroupId, initialPlanId }) {
  const id = useId()
  const summaryId = id + '-summary'
  const ref = useServicesReveal()
  const initialGroup = packages.find(group => group.id === initialGroupId)
  const [billing, setBilling] = useState(initialGroup?.billing || 'monthly')
  const [services, setServices] = useState(() => ({ monthly: 'social-media', 'one-time': 'social-media',
    ...(initialGroup && { [initialGroup.billing]: initialGroup.service }) }))
  const [planIds, setPlanIds] = useState(() => initialGroup && initialPlanId ? { [initialGroup.id]: initialPlanId } : {})
  const [currency, setCurrency] = useState('PHP')
  const groups = availableMarketingGroups(packages, preview)
  const { group, plan } = selectMarketingPlan(groups, billing, services[billing], planIds)
  const estimate = group && plan ? buildMarketingEstimate(group, plan, currency) : null

  return (
    <div className={styles.selector} ref={ref}>
      <div className={styles.columns} data-services-reveal="">
        <div className={styles.options}>
          <fieldset className={styles.billing}>
            <legend>Choose your package</legend>
            <div className={styles.billingChoices}>
              {billingModes.map(mode => (
                <Choice key={mode.id} name={id + '-billing'} value={mode.id} selected={billing === mode.id}
                  onSelect={() => setBilling(mode.id)}><strong>{mode.name}</strong><small>{mode.description}</small></Choice>
              ))}
            </div>
          </fieldset>
          <ServiceChoices groups={groups} billing={billing} group={group} currency={currency} id={id}
            onSelect={service => setServices(previous => ({ ...previous, [billing]: service }))} />
          {estimate ? <>
            <div className={styles.startingPoint}>
              <h4>Find your starting point</h4>
              <a href={'#' + summaryId} className={styles.viewSummary}>View summary</a>
            </div>
            <PlanChoices group={group} plan={plan} currency={currency} id={id} preview={preview}
              onSelect={planId => setPlanIds(previous => ({ ...previous, [group.id]: planId }))} />
            <section className={styles.inclusions} aria-labelledby={id + '-inclusions'}>
              <h4 id={id + '-inclusions'}>What’s Included</h4>
              {estimate.inclusions.length ? <ul>{estimate.inclusions.map((line, index) => <li key={index}>{line}</li>)}</ul> :
                <p className={styles.emptyCopy}>Add full inclusions in the editor.</p>}
            </section>
            <section className={styles.scope} aria-labelledby={id + '-scope'}>
              <h4 id={id + '-scope'}>Scope and Limitation</h4>
              <p>{estimate.scope || 'Add scope and limitations in the editor.'}</p>
            </section>
          </> : <div className={styles.empty} role="status">
            <p>{billing === 'monthly' ? 'Monthly packages' : 'One-time services'} are being prepared.</p>
            {!preview && <Link to="/contact#contact-form">Contact us to discuss your project</Link>}
          </div>}
        </div>
        {estimate && <Summary estimate={estimate} currency={currency} onCurrency={setCurrency} id={summaryId} preview={preview} />}
        <p className={styles.srOnly} role="status">{estimate ? estimate.plan + '. ' + estimate.service + '. ' +
          (estimate.monthly ? 'Monthly starting price: ' + estimate.price : 'One-Time. Custom Quote. Preferred currency: ' + currency) : ''}</p>
      </div>
    </div>
  )
}
