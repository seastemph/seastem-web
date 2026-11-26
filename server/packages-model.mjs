export const websiteTypes = ['landing-page', 'business-website', 'booking-website']
const tierIds = ['starter', 'best-offer', 'premium']
const groupIds = ['design-content', 'development', 'optimization-support']

export class CatalogError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

function requireField(condition, message) {
  if (!condition) throw new CatalogError(422, 'invalid_package', message)
}

function textField(value, field, publishing, maxLength = 300) {
  requireField(typeof value === 'string' && value.length <= maxLength, `${field} must be text of up to ${maxLength} characters.`)
  const text = value.trim()
  requireField(!publishing || text.length > 0, `Enter ${field} before publishing.`)
  return text
}

function textList(values, field, publishing) {
  requireField(Array.isArray(values) && values.length <= 40, `Enter a list of up to 40 items for ${field}.`)
  const lines = values.map(value => textField(value, field, publishing))
  requireField(!publishing || lines.length > 0, `Enter at least one item for ${field}.`)
  return lines
}

function currencyAmount(value, field, publishing) {
  if (value === null && !publishing) return null
  const validAmount = typeof value === 'number' && Number.isFinite(value) && value > 0
    && Number.isSafeInteger(Math.round(value * 100)) && Math.round(value * 100) / 100 === value
  requireField(validAmount, `Enter a positive ${field} with up to two decimal places.`)
  return value
}

// Construct a fresh document from the editable fields. Neither database metadata nor
// additional client-supplied properties are copied into the public snapshot.
export function readPackage(value, id, publishing) {
  requireField(websiteTypes.includes(id) && value?.id === id, 'The website type does not match the requested package.')
  const name = textField(value.name, 'the website name', publishing, 100)
  requireField(Array.isArray(value.addons) && value.addons.length <= 50, 'Provide up to 50 extras.')
  const addonIds = new Set()
  const addons = value.addons.map(addon => {
    requireField(typeof addon?.id === 'string' && /^[a-z0-9-]{1,64}$/.test(addon.id) && !addonIds.has(addon.id), 'Each extra needs a unique ID.')
    requireField(groupIds.includes(addon.group) && typeof addon.recurring === 'boolean', 'Check the group and billing type for each extra.')
    addonIds.add(addon.id)
    return { id: addon.id, group: addon.group, name: textField(addon.name, 'the extra name', publishing, 100), recurring: addon.recurring }
  })
  requireField(Array.isArray(value.tiers) && value.tiers.length === tierIds.length, 'Provide all three Website Builder tiers.')
  const tiers = tierIds.map(id => {
    const tier = value.tiers.find(item => item?.id === id)
    requireField(tier, `Provide the ${id} tier.`)
    const included = tier.includedAddonIds
    requireField(Array.isArray(included) && included.every(ref => addonIds.has(ref)) && new Set(included).size === included.length,
      `Check the included extras for ${id}.`)
    return {
      id,
      name: textField(tier.name, `the ${id} name`, publishing, 100),
      prices: {
        PHP: currencyAmount(tier.prices?.PHP, `${id} PHP price`, publishing),
        USD: currencyAmount(tier.prices?.USD, `${id} USD price`, publishing),
      },
      highlights: textList(tier.highlights, `${id} comparison highlights`, publishing),
      inclusions: textList(tier.inclusions, `${id} inclusions`, publishing),
      includedAddonIds: [...included],
    }
  })
  return { id, name, tiers, addons }
}
