import { formatPrice } from '../packages/estimate.js'

export function marketingPrice(amount, currency) {
  return Number.isFinite(amount) && amount > 0 ? formatPrice(amount, currency) : 'Price not set'
}

export function availableMarketingGroups(packages, preview = false) {
  return packages.map(group => ({ ...group, plans: group.plans.filter(plan => preview || plan.visible) }))
    .filter(group => group.plans.length > 0)
}

export function selectMarketingPlan(groups, billing, service, planIds = {}) {
  const options = groups.filter(group => group.billing === billing)
  const group = options.find(item => item.service === service) ?? options[0]
  if (!group) return { group: null, plan: null }
  return { group, plan: group.plans.find(item => item.id === planIds[group.id]) ?? group.plans[0] }
}

export function lowestMarketingPrice(group, currency) {
  const prices = group.plans.map(plan => plan.prices?.[currency]).filter(value => Number.isFinite(value) && value > 0)
  return prices.length ? marketingPrice(Math.min(...prices), currency) : 'Price not set'
}

export function buildMarketingEstimate(group, plan, currency) {
  const monthly = group.billing === 'monthly'
  return {
    service: group.name,
    plan: plan.name,
    monthly,
    currency,
    price: monthly ? marketingPrice(plan.prices?.[currency], currency) : 'Custom Quote',
    inclusions: plan.inclusions.filter(line => line.trim()),
    scope: plan.scope,
    summaryNote: plan.summaryNote,
    delivery: plan.delivery || 'To Be Agreed',
  }
}

export function marketingQuoteMessage(estimate) {
  const lines = [
    'I’d like to request a marketing plan.',
    'Service: ' + estimate.service,
    'Plan: ' + estimate.plan,
    'Billing: ' + (estimate.monthly ? 'Monthly' : 'One-Time'),
    'Preferred currency: ' + estimate.currency,
    estimate.monthly ? 'Monthly starting price: ' + estimate.price : 'Pricing: Custom Quote',
  ]
  if (!estimate.monthly) lines.push('Delivery: ' + estimate.delivery)
  if (estimate.scope.trim()) lines.push('Scope and limitations: ' + estimate.scope)
  return lines.join('\n')
}
