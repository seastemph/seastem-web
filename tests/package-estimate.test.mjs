import assert from 'node:assert/strict'
import test from 'node:test'
import { packageSeeds } from '../src/features/packages/catalog.js'
import { buildEstimate, formatPrice, quoteMessage } from '../src/features/packages/estimate.js'

const [landing, business, booking] = packageSeeds
const [starter, best, premium] = landing.tiers

test('builder tiers use independently authored currency prices', () => {
  for (const [tier, php, usd] of [
    [starter, '₱4,990', 'US$150'], [best, '₱12,000', 'US$500'], [premium, '₱30,000', 'US$1,500'],
  ]) {
    assert.equal(buildEstimate(landing, 'builder', tier, 'PHP', []).price, php)
    assert.equal(buildEstimate(landing, 'builder', tier, 'USD', []).price, usd)
  }
})

test('optional work and recurring services are individually quoted and included extras cannot be charged', () => {
  const requested = ['content-editing', 'copywriting', 'ongoing-maintenance']
  const starterEstimate = buildEstimate(landing, 'builder', starter, 'PHP', requested)
  assert.deepEqual(starterEstimate.additions.map(item => item.name), ['Copywriting'])
  assert.deepEqual(starterEstimate.recurring.map(item => item.name), ['Ongoing Maintenance'])
  assert.match(quoteMessage(starterEstimate), /Optional additions \(quoted after consultation\): Copywriting/)
  assert.match(quoteMessage(starterEstimate), /Recurring services \(quoted after consultation\): Ongoing Maintenance/)
  const premiumEstimate = buildEstimate(landing, 'builder', premium, 'USD', requested)
  assert.equal(premiumEstimate.additions.length, 0)
  assert.match(quoteMessage(premiumEstimate), /US\$1,500 \(USD\)/)
  assert.doesNotMatch(quoteMessage(premiumEstimate), /Optional additions/)
})

test('switching to a custom build removes builder prices, tiers, and extras from the inquiry', () => {
  const custom = buildEstimate(landing, 'custom', premium, 'USD', ['additional-pages', 'ongoing-maintenance'])
  assert.equal(custom.price, null)
  assert.equal(custom.tier, null)
  assert.deepEqual(custom.additions, [])
  assert.deepEqual(custom.recurring, [])
  assert.match(quoteMessage(custom), /Custom-coded Website/)
  assert.doesNotMatch(quoteMessage(custom), /US\$|₱|Premium|Maintenance/)
})

test('future website drafts start with blank prices rather than a free estimate', () => {
  assert.deepEqual(packageSeeds.map(item => item.id), ['landing-page', 'business-website', 'booking-website'])
  for (const website of [business, booking]) {
    for (const tier of website.tiers) {
      assert.deepEqual(tier.prices, { PHP: null, USD: null })
      assert.equal(formatPrice(tier.prices.PHP, 'PHP'), 'Price pending')
    }
  }
})
