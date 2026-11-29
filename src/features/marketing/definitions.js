export const billingModes = [
  { id: 'monthly', name: 'Monthly Packages', description: 'Ongoing Marketing Support' },
  { id: 'one-time', name: 'One-Time Services', description: 'Focused Projects' },
]

export const marketingServices = [
  { id: 'social-media', name: 'Social Media Management' },
  { id: 'seo', name: 'Search Engine Optimization (SEO)' },
  { id: 'email', name: 'Email Marketing' },
  { id: 'branding', name: 'Branding & Design' },
]

export const marketingGroups = billingModes.flatMap(billing => marketingServices
  .filter(service => billing.id === 'one-time' || service.id !== 'branding')
  .map(service => ({ id: `${billing.id}-${service.id}`, service: service.id, billing: billing.id, name: service.name })))

export const marketingPlanIds = {
  'monthly-social-media': ['starter', 'advanced', 'pro'],
  'monthly-seo': ['starter', 'advanced', 'pro'],
  'monthly-email': ['starter', 'advanced', 'pro'],
  'one-time-social-media': ['account-audit', 'profile-setup', 'content-batch'],
  'one-time-seo': ['website-audit', 'keyword-research', 'on-page-optimization'],
  'one-time-email': ['account-setup', 'email-template-design', 'single-campaign', 'welcome-sequence'],
  'one-time-branding': ['logo-design', 'graphic-design', 'brand-style-guide'],
}
