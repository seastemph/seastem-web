import assert from 'node:assert/strict'
import test from 'node:test'
import { availableMarketingGroups, buildMarketingEstimate, lowestMarketingPrice, marketingPrice, marketingQuoteMessage, selectMarketingPlan } from '../src/features/marketing/estimate.js'

const starter = { id: 'starter', name: 'Starter', prices: { PHP: 5000, USD: 150 }, visible: true,
  inclusions: ['6 static posts', 'Facebook management', 'Monthly report'], scope: 'One platform.', summaryNote: 'Client supplies brand assets.', delivery: '' }
const monthly = { id: 'monthly-social-media', service: 'social-media', billing: 'monthly', name: 'Social Media Management', plans: [starter] }
const once = { id: 'one-time-branding', service: 'branding', billing: 'one-time', name: 'Branding & Design',
  plans: [{ ...starter, id: 'logo-design', name: 'Logo Design', prices: null, delivery: 'To Be Agreed' }] }

test('marketing monthly prices use separately authored currencies and zero is an unset price', () => {
  assert.equal(buildMarketingEstimate(monthly, starter, 'PHP').price, '₱5,000')
  assert.equal(buildMarketingEstimate(monthly, starter, 'USD').price, 'US$150')
  assert.equal(marketingPrice(0, 'PHP'), 'Price not set')
  assert.equal(marketingPrice(null, 'USD'), 'Price not set')
  assert.equal(lowestMarketingPrice({ ...monthly, plans: [{ ...starter, prices: { PHP: 0 } }, starter] }, 'PHP'), '₱5,000')
})

test('hidden plans are excluded from public selection and can still be inspected in preview', () => {
  const hidden = { ...once, plans: [{ ...once.plans[0], visible: false }] }
  assert.deepEqual(availableMarketingGroups([monthly, hidden]), [monthly])
  assert.equal(availableMarketingGroups([monthly, hidden], true).length, 2)
})

test('billing changes select valid dependent options without carrying branding into monthly packages', () => {
  const groups = [monthly, once]
  assert.equal(selectMarketingPlan(groups, 'monthly', 'branding', { [monthly.id]: 'missing' }).plan.id, 'starter')
  assert.equal(selectMarketingPlan(groups, 'one-time', 'branding', { [once.id]: 'logo-design' }).plan.id, 'logo-design')
  assert.deepEqual(selectMarketingPlan([monthly], 'one-time', 'social-media'), { group: null, plan: null })
})

test('contact handoff includes the selected monthly price and one-time preferred currency without a fabricated amount', () => {
  const recurring = marketingQuoteMessage(buildMarketingEstimate(monthly, starter, 'USD'))
  assert.match(recurring, /Monthly starting price: US\$150/)
  assert.match(recurring, /Scope and limitations: One platform/)
  const project = marketingQuoteMessage(buildMarketingEstimate(once, once.plans[0], 'PHP'))
  assert.match(project, /Plan: Logo Design/)
  assert.match(project, /Billing: One-Time/)
  assert.match(project, /Preferred currency: PHP/)
  assert.match(project, /Pricing: Custom Quote/)
  assert.match(project, /Delivery: To Be Agreed/)
  assert.doesNotMatch(project, /₱|US\$|Monthly starting price/)
})
