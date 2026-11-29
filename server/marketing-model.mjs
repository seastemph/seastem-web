import { marketingGroups, marketingPlanIds } from '../src/features/marketing/definitions.js'
import { CatalogError } from './packages-model.mjs'

export const marketingGroupIds = marketingGroups.map(group => group.id)

function requireField(condition, message) {
  if (!condition) throw new CatalogError(422, 'invalid_package', message)
}

function text(value, field, required, limit = 300) {
  requireField(typeof value === 'string' && value.length <= limit, `${field} must be text of up to ${limit} characters.`)
  const result = value.trim()
  requireField(!required || result.length > 0, `Enter ${field} before publishing.`)
  return result
}

function price(value, field, required) {
  requireField(typeof value === 'number' && Number.isFinite(value) && value >= 0
    && Number.isSafeInteger(Math.round(value * 100)) && Math.round(value * 100) / 100 === value,
  `Enter a non-negative ${field} with up to two decimal places.`)
  requireField(!required || value > 0, `Enter a positive ${field} before publishing. Zero means price not set.`)
  return value
}

export function readMarketingPackage(value, id, publishing) {
  const group = marketingGroups.find(item => item.id === id)
  requireField(group && value?.id === id && value.service === group.service && value.billing === group.billing,
    'The service and billing type must match the requested marketing package.')
  const allowed = marketingPlanIds[id]
  requireField(Array.isArray(value.plans) && value.plans.length === allowed.length, 'Provide every plan for this marketing service.')
  const seen = new Set()
  const plans = value.plans.map(plan => {
    requireField(plan && allowed.includes(plan.id) && !seen.has(plan.id), 'Each marketing plan needs its original unique ID.')
    seen.add(plan.id)
    requireField(typeof plan.visible === 'boolean', 'Choose whether each marketing plan is visible.')
    const required = publishing && plan.visible
    const fieldName = (typeof plan.name === 'string' && plan.name.trim()) || plan.id
    requireField(Array.isArray(plan.inclusions) && plan.inclusions.length <= 40, `Provide up to 40 full inclusions for ${fieldName}.`)
    const inclusions = plan.inclusions.map(line => text(line, `${fieldName} inclusion`, required))
    requireField(!required || inclusions.length > 0, `Enter at least one full inclusion for ${fieldName} before publishing.`)
    requireField(group.billing === 'monthly' || plan.prices === null, 'One-time services use Custom Quote and must not include numeric prices.')
    return {
      id: plan.id,
      name: text(plan.name, 'the plan name', required, 100),
      prices: group.billing === 'monthly' ? {
        PHP: price(plan.prices?.PHP, `${fieldName} PHP price`, required),
        USD: price(plan.prices?.USD, `${fieldName} USD price`, required),
      } : null,
      inclusions,
      scope: text(plan.scope, `${fieldName} scope and limitations`, required, 2000),
      summaryNote: text(plan.summaryNote, `${fieldName} summary note`, required, 1000),
      delivery: text(plan.delivery, `${fieldName} delivery`, required && group.billing === 'one-time', 200),
      visible: plan.visible,
    }
  })
  return { id, service: group.service, billing: group.billing, name: text(value.name, 'the service name', publishing, 100), plans }
}

// Preserve hidden work in the draft while publishing only the reviewed visible plans.
export function publishedMarketingPackage(draft) {
  return { ...draft, plans: draft.plans.filter(plan => plan.visible) }
}
