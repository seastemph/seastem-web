import { useState } from 'react'
import { addonGroups } from '../../features/packages/addonGroups.js'
import styles from './AdminPage.module.css'

const tierLabels = { starter: 'Starter', 'best-offer': 'Best Offer', premium: 'Premium' }

function LineList({ label, values, onChange, rows }) {
  return (
    <label className={styles.field}>{label}
      <span className={styles.help}>One item per line</span>
      <textarea rows={rows} value={values.join('\n')} onChange={event => onChange(event.target.value.split('\n'))} />
    </label>
  )
}

export default function PackageFields({ draft, onChange, disabled }) {
  const [tierId, setTierId] = useState('starter')
  const tier = draft.tiers.find(item => item.id === tierId)
  function changeTier(changes) {
    onChange({ ...draft, tiers: draft.tiers.map(item => item.id === tierId ? { ...item, ...changes } : item) })
  }
  function changeAddon(id, changes) {
    onChange({ ...draft, addons: draft.addons.map(item => item.id === id ? { ...item, ...changes } : item) })
  }
  function changeInclusion(tierKey, addonId, checked) {
    onChange({ ...draft, tiers: draft.tiers.map(item => {
      if (item.id !== tierKey) return item
      const ids = item.includedAddonIds.filter(id => id !== addonId)
      if (checked) ids.push(addonId)
      return { ...item, includedAddonIds: ids }
    }) })
  }
  function removeAddon(addonId) {
    onChange({
      ...draft, addons: draft.addons.filter(item => item.id !== addonId),
      tiers: draft.tiers.map(item => ({ ...item, includedAddonIds: item.includedAddonIds.filter(id => id !== addonId) })),
    })
  }

  return (
    <fieldset className={styles.fields} disabled={disabled}>
      <legend className={styles.srOnly}>Package details</legend>
      <label className={styles.field}>Website type name
        <input value={draft.name} onChange={event => onChange({ ...draft, name: event.target.value })} />
      </label>

      <section className={styles.formSection} aria-label="Website Builder tiers">
        <h3>Website Builder tiers</h3>
        <div className={styles.tiers} role="group" aria-label="Choose a tier to edit">
          {draft.tiers.map(item => (
            <button key={item.id} type="button" aria-pressed={item.id === tierId} onClick={() => setTierId(item.id)}>
              {item.name || tierLabels[item.id]}
            </button>
          ))}
        </div>
        <div className={styles.grid} key={tier.id}>
          <label className={styles.field}>Tier name
            <input value={tier.name} onChange={event => changeTier({ name: event.target.value })} />
          </label>
          <div className={styles.prices}>
            {['PHP', 'USD'].map(currency => (
              <label className={styles.field} key={currency}>Starting price ({currency})
                <input type="number" inputMode="decimal" min="0.01" step="0.01" value={tier.prices[currency] ?? ''}
                  onChange={event => {
                    const input = event.target
                    changeTier({ prices: { ...tier.prices, [currency]: input.value === '' ? null : input.valueAsNumber } })
                  }}
                />
              </label>
            ))}
          </div>
          <LineList label="Comparison highlights" rows={3} values={tier.highlights} onChange={highlights => changeTier({ highlights })} />
          <LineList label="Full inclusions" rows={5} values={tier.inclusions} onChange={inclusions => changeTier({ inclusions })} />
        </div>
      </section>

      <section className={styles.formSection} aria-label="Add-ons">
        <h3>Add-ons</h3>
        <p className={styles.help}>Select the tiers that include each service. Visitors can request a separate quote in the other tiers.</p>
        {addonGroups.map(group => (
          <details className={styles.group} key={group.id}>
            <summary>{group.name}</summary>
            <div className={styles.groupBody}>
              {draft.addons.filter(addon => addon.group === group.id).map((addon, index) => (
                <fieldset className={styles.addon} key={addon.id}>
                  <legend className={styles.srOnly}>{addon.name || `New add-on ${index + 1}`}</legend>
                  <label className={styles.field}>Add-on name
                    <input value={addon.name} onChange={event => changeAddon(addon.id, { name: event.target.value })} />
                  </label>
                  <fieldset className={styles.checkGroup}>
                    <legend>Included with</legend>
                    {draft.tiers.map(item => (
                      <label key={item.id} className={styles.check}>
                        <input type="checkbox" checked={item.includedAddonIds.includes(addon.id)}
                          onChange={event => changeInclusion(item.id, addon.id, event.target.checked)} />
                        {item.name || tierLabels[item.id]}
                      </label>
                    ))}
                  </fieldset>
                  <div className={styles.addonActions}>
                    <label className={styles.check}>
                      <input type="checkbox" checked={addon.recurring} onChange={event => changeAddon(addon.id, { recurring: event.target.checked })} />
                      Recurring service
                    </label>
                    <button type="button" className={styles.textButton} onClick={() => removeAddon(addon.id)}
                      aria-label={`Remove ${addon.name || 'add-on'}`}>Remove</button>
                  </div>
                </fieldset>
              ))}
              <button className={styles.secondary} type="button" onClick={() => onChange({
                ...draft, addons: [...draft.addons, { id: crypto.randomUUID(), group: group.id, name: '', recurring: false }],
              })}>Add service</button>
            </div>
          </details>
        ))}
      </section>
    </fieldset>
  )
}
