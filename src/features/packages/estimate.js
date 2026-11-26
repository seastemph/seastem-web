const numbers = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 })

export function formatPrice(amount, currency) {
  if (!Number.isFinite(amount)) return 'Price pending'
  return (currency === 'PHP' ? '₱' : 'US$') + numbers.format(amount)
}

export function buildEstimate(website, approach, tier, currency, requestedIds) {
  const custom = approach === 'custom'
  const selectedExtras = custom ? [] : website.addons.filter(addon =>
    requestedIds.includes(addon.id) && !tier.includedAddonIds.includes(addon.id),
  )
  return {
    website: website.name, custom, currency,
    tier: custom ? null : tier,
    price: custom ? null : formatPrice(tier.prices[currency], currency),
    additions: selectedExtras.filter(addon => !addon.recurring),
    recurring: selectedExtras.filter(addon => addon.recurring),
  }
}

export function quoteMessage(estimate) {
  const introduction = 'I’d like to request a quote for a ' + estimate.website + '.'
  if (estimate.custom) return [introduction, 'Build approach: Custom-coded Website', 'Pricing: Quoted after consultation'].join('\n')

  const lines = [
    introduction,
    'Build approach: Website Builder',
    'Tier: ' + estimate.tier.name,
    'One-time build from ' + estimate.price + ' (' + estimate.currency + ')',
  ]
  for (const [label, extras] of [['Optional additions', estimate.additions], ['Recurring services', estimate.recurring]]) {
    if (extras.length) lines.push(label + ' (quoted after consultation): ' + extras.map(extra => extra.name).join(', '))
  }
  return lines.join('\n')
}
