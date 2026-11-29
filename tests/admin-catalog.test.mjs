import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareWebsiteDraft, prepareMarketingDraft, publicationStatus } from '../src/pages/AdminPage/adminCatalog.js'
import { packageSeeds } from '../src/features/packages/catalog.js'
import { marketingSeeds } from '../src/features/marketing/catalog.js'
import { publishedMarketingPackage } from '../server/marketing-model.mjs'

test('website editor prepares full inclusions and removes obsolete highlights from legacy records', () => {
  const draft = structuredClone(packageSeeds[0])
  draft.name = '  Landing Page  '
  draft.tiers[0].highlights = ['Legacy comparison summary']
  draft.tiers[0].inclusions = ['  Complete service  ', '', '  ', 'Second inclusion']
  const prepared = prepareWebsiteDraft(draft)
  assert.equal(prepared.name, 'Landing Page')
  assert.deepEqual(prepared.tiers[0].inclusions, ['Complete service', 'Second inclusion'])
  assert.ok(prepared.tiers.every(tier => !Object.hasOwn(tier, 'highlights')))
  assert.deepEqual(draft.tiers[0].highlights, ['Legacy comparison summary'])
})

test('marketing preparation preserves unset prices, hidden plans and admin ordering without changing the draft', () => {
  const draft = structuredClone(marketingSeeds[0])
  draft.plans.reverse()
  draft.plans[0].visible = false
  draft.plans[0].name = '  Pro  '
  draft.plans[0].inclusions = ['  Full service  ', '', 'Second service']
  draft.plans[0].scope = '  Agreed scope  '
  draft.plans[0].summaryNote = '  Client supplies assets  '
  const prepared = prepareMarketingDraft(draft)
  assert.deepEqual(prepared.plans.map(plan => plan.id), ['pro', 'advanced', 'starter'])
  assert.deepEqual(prepared.plans[0].prices, { PHP: 0, USD: 0 })
  assert.equal(prepared.plans[0].visible, false)
  assert.equal(prepared.plans[0].name, 'Pro')
  assert.equal(prepared.plans[0].scope, 'Agreed scope')
  assert.equal(prepared.plans[0].summaryNote, 'Client supplies assets')
  assert.deepEqual(prepared.plans[0].inclusions, ['Full service', 'Second service'])
  assert.equal(draft.plans[0].name, '  Pro  ')
})

test('one-time preparation keeps custom-quote pricing and trims delivery details', () => {
  const draft = structuredClone(marketingSeeds.find(group => group.billing === 'one-time'))
  draft.plans[0].delivery = '  To Be Agreed  '
  const prepared = prepareMarketingDraft(draft)
  assert.ok(prepared.plans.every(plan => plan.prices === null))
  assert.equal(prepared.plans[0].delivery, 'To Be Agreed')
})

test('publication status compares only visible marketing plans and still detects changes that affect visitors', () => {
  const draft = structuredClone(marketingSeeds[0])
  draft.plans[1].visible = false
  const record = { draft, published: structuredClone(publishedMarketingPackage(draft)) }
  assert.equal(publicationStatus(record, true), 'Published')
  record.draft.plans[1].scope = 'Private unfinished work'
  assert.equal(publicationStatus(record, true), 'Published')
  record.draft.plans[1].visible = true
  assert.equal(publicationStatus(record, true), 'Unpublished changes')
  assert.equal(publicationStatus({ draft, published: null }, true), 'Unpublished')
  assert.equal(publicationStatus({ draft: packageSeeds[0], published: packageSeeds[0] }), 'Published')
})
