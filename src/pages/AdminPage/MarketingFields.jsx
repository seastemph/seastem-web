import styles from './AdminPage.module.css'

export default function MarketingFields({ draft, onChange, disabled, selectedPlanId, onSelectPlan }) {
  const plan = draft.plans.find(item => item.id === selectedPlanId) ?? draft.plans[0]
  const position = draft.plans.findIndex(item => item.id === plan?.id)
  const monthly = draft.billing === 'monthly'

  function changePlan(changes) {
    onChange({ ...draft, plans: draft.plans.map(item => item.id === plan.id ? { ...item, ...changes } : item) })
  }

  function movePlan(direction) {
    const plans = [...draft.plans]
    const next = position + direction
    if (next < 0 || next >= plans.length) return
    ;[plans[position], plans[next]] = [plans[next], plans[position]]
    onSelectPlan(plan.id)
    onChange({ ...draft, plans })
  }

  return (
    <fieldset className={styles.fields} disabled={disabled}>
      <legend className={styles.srOnly}>Marketing package details</legend>
      <p className={styles.help}>Review the suggested wording and scope before publishing. Changes remain private until you publish this service group.</p>
      <label className={styles.field}>Service name
        <input maxLength={100} value={draft.name} onChange={event => onChange({ ...draft, name: event.target.value })} />
      </label>
      <section className={styles.formSection} aria-label="Marketing plans">
        <h3>{monthly ? 'Monthly plans' : 'One-time services'}</h3>
        <div className={styles.tiers} role="group" aria-label="Choose a marketing plan to edit">
          {draft.plans.map(item => (
            <button key={item.id} type="button" aria-pressed={item.id === plan?.id} onClick={() => onSelectPlan(item.id)}>
              {item.name || 'Unnamed plan'}{item.visible ? '' : ' · Hidden'}
            </button>
          ))}
        </div>
        {plan && <div className={styles.grid} key={plan.id}>
          <label className={styles.field}>Plan name
            <input maxLength={100} value={plan.name} onChange={event => changePlan({ name: event.target.value })} />
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={plan.visible} onChange={event => changePlan({ visible: event.target.checked })} />
            Show this plan when published
          </label>
          <div>
            <p className={styles.help}>Display position: {position + 1} of {draft.plans.length}</p>
            <div className={styles.actions}>
              <button className={styles.secondary} type="button" disabled={position === 0} onClick={() => movePlan(-1)}>Move earlier</button>
              <button className={styles.secondary} type="button" disabled={position === draft.plans.length - 1} onClick={() => movePlan(1)}>Move later</button>
            </div>
          </div>
          {monthly ? <div>
            <div className={styles.prices}>
              {['PHP', 'USD'].map(currency => (
                <label className={styles.field} key={currency}>Monthly starting price ({currency})
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={plan.prices[currency] ?? 0}
                    onChange={event => changePlan({ prices: { ...plan.prices, [currency]: event.target.value === '' ? 0 : event.target.valueAsNumber } })} />
                </label>
              ))}
            </div>
            <p className={styles.help}>0 means price not set. Enter positive PHP and USD prices for every visible monthly plan before publishing.</p>
          </div> : <p className={styles.help}>Pricing: Custom Quote. Customers can select their preferred quote currency.</p>}
          <label className={styles.field}>Full inclusions
            <span className={styles.help}>One item per line.{monthly ? ' The first two items also appear in the summary.' : ''}</span>
            <textarea rows={6} value={plan.inclusions.join('\n')} onChange={event => changePlan({ inclusions: event.target.value.split('\n') })} />
          </label>
          <label className={styles.field}>Scope and limitations
            <textarea rows={4} value={plan.scope} onChange={event => changePlan({ scope: event.target.value })} />
          </label>
          <label className={styles.field}>Summary note
            <span className={styles.help}>The short note above the contact link.</span>
            <textarea rows={3} value={plan.summaryNote} onChange={event => changePlan({ summaryNote: event.target.value })} />
          </label>
          {!monthly && <label className={styles.field}>Delivery
            <input value={plan.delivery} onChange={event => changePlan({ delivery: event.target.value })} />
          </label>}
        </div>}
      </section>
    </fieldset>
  )
}
