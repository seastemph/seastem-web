export { addonGroups } from './addonGroups.js'

const addons = [
  { id: 'additional-pages', group: 'design-content', name: 'Additional Pages', recurring: false },
  { id: 'copywriting', group: 'design-content', name: 'Copywriting', recurring: false },
  { id: 'content-editing', group: 'development', name: 'Content Editing', recurring: false },
  { id: 'analytics-setup', group: 'optimization-support', name: 'Analytics Setup', recurring: false },
  { id: 'ongoing-maintenance', group: 'optimization-support', name: 'Ongoing Maintenance', recurring: true },
]

const landingPage = {
  id: 'landing-page',
  name: 'Landing Page',
  addons,
  tiers: [
    {
      id: 'starter', name: 'Starter', prices: { PHP: 4990, USD: 150 },
      highlights: ['1 page · 5 sections', 'Mobile-friendly layout', '2 revision rounds'],
      inclusions: ['1 page · 5 sections', 'Mobile-friendly layout', 'Basic SEO setup', '2 revision rounds', 'Deployment & handover'],
      includedAddonIds: ['content-editing'],
    },
    {
      id: 'best-offer', name: 'Best Offer', prices: { PHP: 12000, USD: 500 },
      highlights: ['Up to 8 sections', 'Branded layout & inquiry form', 'Tracking setup', '2 revision rounds'],
      inclusions: ['1 page · up to 8 sections', 'Branded styling & mobile layout', 'Inquiry form · up to 8 fields', 'Meta Pixel & Google Search setup', 'Basic SEO setup', '2 revision rounds', 'Testing, deployment & handover'],
      includedAddonIds: ['content-editing'],
    },
    {
      id: 'premium', name: 'Premium', prices: { PHP: 30000, USD: 1500 },
      highlights: ['Up to 10 sections', 'Up to 1,000 words of copywriting', 'Custom design & light animations', '3 revision rounds'],
      inclusions: ['1 page · up to 10 sections', 'Custom design & mobile layout', 'Copywriting · up to 1,000 words', 'Light animations', 'Basic SEO setup', 'Inquiry form · up to 8 fields', 'Meta Pixel & Google Search setup', 'Up to 3 conversion events', '3 revision rounds', 'Testing, deployment & handover'],
      includedAddonIds: ['content-editing', 'copywriting'],
    },
  ],
}

function makeUnpublishedWebsite(id, name) {
  return {
    id, name,
    addons: addons.map(addon => ({ ...addon })),
    tiers: landingPage.tiers.map(tier => ({
      id: tier.id, name: tier.name, prices: { PHP: null, USD: null },
      highlights: [], inclusions: [], includedAddonIds: [],
    })),
  }
}

export const packageSeeds = [
  landingPage,
  makeUnpublishedWebsite('business-website', 'Business Website'),
  makeUnpublishedWebsite('booking-website', 'Booking Website'),
]
